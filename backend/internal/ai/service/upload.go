package service

import (
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
)

// ErrInvalid bọc lỗi do dữ liệu web khác gửi lên.
var ErrInvalid = errors.New("invalid request")

func invalid(format string, a ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalid, fmt.Sprintf(format, a...))
}

// MaxAudioBytes là giới hạn mỗi file gửi lên; WAV dài được chia nhỏ ở worker nên được lớn hơn các định dạng nén.
const MaxAudioBytes = 200 << 20

// Submission là một yêu cầu phân tích từ web khác: ghi âm hoặc bản chữ có sẵn.
type Submission struct {
	ExternalRef string       `json:"external_ref"`
	ProfileID   string       `json:"profile"`
	Direction   string       `json:"direction"` // inbound | outbound | internal
	Language    string       `json:"language"`
	AgentID     string       `json:"agent_id"`
	OccurredAt  time.Time    `json:"occurred_at"`
	KnownPhones []string     `json:"known_phones"`
	KnownNames  []string     `json:"known_names"`
	Transcript  []Transcript `json:"transcript"`

	// File đang mở; Caller và Callee đi thành cặp.
	Audio, Caller, Callee io.Reader `json:"-"`
}

type Transcript struct {
	Speaker string  `json:"speaker"` // agent | customer
	Start   float64 `json:"start"`
	End     float64 `json:"end"`
	Text    string  `json:"text"`
}

// Submit kiểm tra, lưu file rồi đưa vào hàng đợi.
func (s *Service) Submit(tenantID string, in Submission) (model.Analysis, error) {
	if err := s.CheckEnabled(tenantID); err != nil {
		return model.Analysis{}, err
	}
	switch in.Direction {
	case "", model.DirectionInbound, model.DirectionOutbound, model.DirectionInternal:
	default:
		return model.Analysis{}, invalid("direction must be inbound, outbound or internal")
	}
	if len(in.ExternalRef) > 200 || len(in.AgentID) > 200 || len(in.KnownPhones) > 20 || len(in.KnownNames) > 50 {
		return model.Analysis{}, invalid("a field is too long")
	}
	if in.ProfileID != "" {
		if _, err := s.Store.Profile(tenantID, in.ProfileID); err != nil {
			if errors.Is(err, store.ErrProfileNotFound) {
				return model.Analysis{}, invalid("unknown profile %q", in.ProfileID)
			}
			return model.Analysis{}, err
		}
	}
	if in.OccurredAt.IsZero() {
		in.OccurredAt = time.Now()
	}
	if in.Language == "" {
		in.Language = "vi"
	}
	a := model.Analysis{
		ID: store.NewID(), TenantID: tenantID, Source: model.SourceUpload, ExternalRef: in.ExternalRef, AgentID: in.AgentID,
		ProfileID: in.ProfileID, Status: model.StatusPending, OccurredAt: in.OccurredAt.UTC(),
		Meta: model.Meta{Direction: in.Direction, Language: in.Language, KnownPhones: in.KnownPhones, KnownNames: in.KnownNames},
	}
	files := in.Audio != nil || in.Caller != nil || in.Callee != nil
	if files == (len(in.Transcript) > 0) {
		return a, invalid("send either an audio file or a transcript")
	}
	if !files {
		given, err := utterances(in.Transcript)
		if err != nil {
			return a, err
		}
		a.Source = model.SourceTranscript
		return a, s.Store.Create(a, given)
	}
	err := s.saveAudio(&a, in)
	if err == nil {
		err = s.Store.Create(a, nil)
	}
	if err != nil { // không để lại file mồ côi
		for _, f := range a.Audio.Files() {
			_ = os.Remove(f)
		}
	}
	return a, err
}

func utterances(lines []Transcript) ([]transcribe.Utterance, error) {
	if len(lines) > 5000 {
		return nil, invalid("transcript is too long")
	}
	out := []transcribe.Utterance{}
	for i, l := range lines {
		l.Text = strings.TrimSpace(l.Text)
		if l.Text == "" {
			continue
		}
		if len(l.Text) > 8000 || l.Start < 0 || l.End < 0 {
			return nil, invalid("transcript line %d", i+1)
		}
		switch l.Speaker {
		case model.SpeakerAgent, model.SpeakerCustomer:
		case "", model.SpeakerUnknown:
			l.Speaker = model.SpeakerUnknown
		default:
			return nil, invalid("speaker of transcript line %d must be agent or customer", i+1)
		}
		out = append(out, transcribe.Utterance{Speaker: l.Speaker, Start: l.Start, End: max(l.Start, l.End), Text: l.Text})
	}
	if len(out) == 0 {
		return nil, invalid("transcript is empty")
	}
	return out, nil
}

func (s *Service) saveAudio(a *model.Analysis, in Submission) error {
	if err := os.MkdirAll(s.UploadsDir, 0o700); err != nil {
		return err
	}
	a.Audio.Managed = true
	if in.Audio != nil {
		if in.Caller != nil || in.Callee != nil {
			return invalid("send audio, or audio_caller with audio_callee")
		}
		return s.write(a.ID, in.Audio, &a.Audio.Mixed)
	}
	if in.Caller == nil || in.Callee == nil {
		return invalid("audio_caller and audio_callee must be sent together")
	}
	if err := s.write(a.ID+"-in", in.Caller, &a.Audio.Caller); err != nil {
		return err
	}
	if err := s.write(a.ID+"-out", in.Callee, &a.Audio.Callee); err != nil {
		return err
	}
	// Bản trộn để nghe lại.
	caller, err1 := transcribe.ReadWAV(a.Audio.Caller)
	callee, err2 := transcribe.ReadWAV(a.Audio.Callee)
	if err1 != nil || err2 != nil || caller.Rate != callee.Rate {
		return invalid("audio_caller and audio_callee must be 16-bit PCM wav files with the same sample rate")
	}
	a.Audio.Mixed = filepath.Join(s.UploadsDir, a.ID+".wav")
	return os.WriteFile(a.Audio.Mixed, transcribe.EncodeWAV(mix(caller.Channels[0], callee.Channels[0]), caller.Rate), 0o600)
}

func mix(a, b []int16) []int16 {
	if len(a) < len(b) {
		a, b = b, a
	}
	out := make([]int16, len(a))
	for i, v := range a {
		x := int(v)
		if i < len(b) {
			x += int(b[i])
		}
		out[i] = int16(max(-32768, min(32767, x)))
	}
	return out
}

// write ghi một file, nhận định dạng theo nội dung chứ không tin tên file; path được gán ngay để nơi gọi dọn khi lỗi.
func (s *Service) write(name string, r io.Reader, path *string) error {
	head := make([]byte, 12)
	n, err := io.ReadFull(r, head)
	if err != nil {
		return invalid("the audio file is empty")
	}
	ext, limit := audioType(head[:n]), int64(transcribe.MaxUploadBytes)
	if ext == "" {
		return invalid("unsupported audio, use wav, mp3, m4a, ogg, webm or flac")
	}
	if ext == ".wav" {
		limit = MaxAudioBytes
	}
	*path = filepath.Join(s.UploadsDir, name+ext)
	f, err := os.OpenFile(*path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer f.Close()
	if _, err := f.Write(head); err != nil {
		return err
	}
	size, err := io.Copy(f, io.LimitReader(r, limit))
	if err != nil {
		return err
	}
	if size+int64(n) > limit {
		return invalid("the audio file is larger than %d MB", limit>>20)
	}
	return f.Sync()
}

func audioType(h []byte) string {
	switch s := string(h); {
	case strings.HasPrefix(s, "RIFF") && s[8:12] == "WAVE":
		return ".wav"
	case strings.HasPrefix(s, "ID3"), h[0] == 0xFF && h[1]&0xE0 == 0xE0:
		return ".mp3"
	case s[4:8] == "ftyp":
		return ".m4a"
	case strings.HasPrefix(s, "OggS"):
		return ".ogg"
	case strings.HasPrefix(s, "\x1a\x45\xdf\xa3"):
		return ".webm"
	case strings.HasPrefix(s, "fLaC"):
		return ".flac"
	}
	return ""
}

// Retry chạy lại từ bước được chọn, có thể với hồ sơ khác.
func (s *Service) Retry(tenantID, id, fromStep, profileID string) error {
	if err := s.CheckEnabled(tenantID); err != nil {
		return err
	}
	a, err := s.Store.Get(tenantID, id)
	if err != nil {
		return err
	}
	if fromStep == "" {
		fromStep = model.StepAnalyze
		if a.Segments == nil {
			fromStep = model.StepTranscribe
		}
	}
	if fromStep != model.StepAnalyze && fromStep != model.StepTranscribe {
		return invalid("from_step must be transcribe or analyze")
	}
	if a.Source == model.SourceTranscript && a.Segments != nil {
		fromStep = model.StepAnalyze // bản chữ do web gửi, không có ghi âm để chép lại
	}
	if profileID != "" {
		if _, err := s.Store.Profile(tenantID, profileID); err != nil {
			if errors.Is(err, store.ErrProfileNotFound) {
				return invalid("unknown profile %q", profileID)
			}
			return err
		}
	}
	return s.Store.Requeue(tenantID, id, fromStep, profileID)
}
