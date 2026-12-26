// Package pipeline chạy một phân tích qua bốn bước: chép lời, che số cá nhân, phân tích, kiểm chứng. Kết quả
// được lưu sau từng phần để lần chạy lại chỉ làm phần còn thiếu.
package pipeline

import (
	"context"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
	"github.com/phucnad9121/kallo/backend/internal/ai/verify"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

var (
	ErrDisabled = errors.New("ai analysis is turned off for this tenant")
	ErrBudget   = errors.New("the monthly ai budget has been used up")
	ErrNoAudio  = errors.New("the recording file is missing or empty")
	ErrFormat   = errors.New("the audio format is not supported")
)

// Code đổi lỗi thành mã ổn định cho giao diện và web tích hợp.
func Code(err error) string {
	switch {
	case errors.Is(err, ErrDisabled):
		return "ai_disabled"
	case errors.Is(err, ErrBudget):
		return "budget_exceeded"
	case errors.Is(err, ErrNoAudio):
		return "audio_missing"
	case errors.Is(err, ErrFormat):
		return "unsupported_audio"
	}
	return "provider_error"
}

// Reason là lời giải thích lưu cùng phân tích và trả ra API. Chi tiết của nhà cung cấp (có mã tài khoản) và
// lỗi nội bộ (có đường dẫn file) chỉ nằm trong log của worker.
func Reason(err error) string {
	var a *provider.APIError
	if errors.As(err, &a) {
		return fmt.Sprintf("%s returned status %d %s", a.Provider, a.Status, a.Code)
	}
	for _, known := range []error{ErrDisabled, ErrBudget, ErrNoAudio, ErrFormat, store.ErrProfileNotFound} {
		if errors.Is(err, known) {
			return known.Error()
		}
	}
	return "the analysis could not be completed, see the ai-worker log"
}

// PrivacySource đọc cài đặt quyền riêng tư đang có hiệu lực.
type PrivacySource interface {
	GetPrivacy(tenantID string) (domain.PrivacySettings, error)
}

type Pipeline struct {
	Store    store.Store
	Privacy  PrivacySource
	STT      transcribe.Transcriber
	Analyzer analyze.Analyzer
	Prices   usage.Prices
	Now      func() time.Time
}

// allowed được gọi ngay trước mỗi lần gửi dữ liệu ra ngoài. Đọc cài đặt lỗi thì trả lỗi để thử lại sau,
// tuyệt đối không gửi.
func (p Pipeline) allowed(tenantID string) (domain.PrivacySettings, error) {
	v, err := p.Privacy.GetPrivacy(tenantID)
	if err != nil {
		return v, fmt.Errorf("read privacy settings: %w", err)
	}
	if !v.AIEnabled {
		return v, provider.Permanent(ErrDisabled)
	}
	s, err := p.Store.GetSettings(tenantID)
	if err != nil {
		return v, fmt.Errorf("read ai settings: %w", err)
	}
	if s.MonthlyBudgetUSD > 0 {
		used, err := p.Store.Usage(tenantID, store.MonthStart(p.Now()))
		if err != nil {
			return v, fmt.Errorf("read ai usage: %w", err)
		}
		if used.CostUSD >= s.MonthlyBudgetUSD {
			return v, provider.Permanent(ErrBudget)
		}
	}
	return v, nil
}

// Run xử lý việc j tới khi có kết luận.
func (p Pipeline) Run(ctx context.Context, j store.Job) error {
	a, err := p.Store.Get(j.TenantID, j.AnalysisID)
	if err != nil {
		return err
	}
	if j.FromStep != model.StepAnalyze || a.Segments == nil {
		if err := p.transcript(ctx, j, &a); err != nil {
			return err
		}
	}
	return p.analyze(ctx, j, a)
}

type track struct {
	channel string
	speaker string
	audio   []int16
	rate    int
	file    string // khác rỗng: gửi nguyên file vì không giải mã được
}

func hasAudio(path string) bool {
	info, err := os.Stat(path)
	return path != "" && err == nil && !info.IsDir() && info.Size() > 44
}

// tracks mở ghi âm: hai file riêng, một file hai kênh, hoặc một kênh chung chưa biết ai nói.
func tracks(a model.Analysis) ([]track, float64, error) {
	caller, callee := model.SpeakersFor(a.Meta.Direction)
	load := func(path string) (transcribe.Audio, error) {
		au, err := transcribe.ReadWAV(path)
		if errors.Is(err, transcribe.ErrNotPCM) {
			return au, provider.Permanent(fmt.Errorf("%w: %s", ErrFormat, filepath.Ext(path)))
		}
		return au, err
	}
	if hasAudio(a.Audio.Caller) && hasAudio(a.Audio.Callee) {
		in, err := load(a.Audio.Caller)
		if err != nil {
			return nil, 0, err
		}
		out, err := load(a.Audio.Callee)
		if err != nil {
			return nil, 0, err
		}
		return []track{
			{channel: model.ChannelCaller, speaker: caller, audio: in.Channels[0], rate: in.Rate},
			{channel: model.ChannelCallee, speaker: callee, audio: out.Channels[0], rate: out.Rate},
		}, math.Max(in.Seconds(), out.Seconds()), nil
	}
	if !hasAudio(a.Audio.Mixed) {
		return nil, 0, provider.Permanent(ErrNoAudio)
	}
	au, err := transcribe.ReadWAV(a.Audio.Mixed)
	if errors.Is(err, transcribe.ErrNotPCM) {
		return []track{{channel: model.ChannelMixed, speaker: model.SpeakerUnknown, file: a.Audio.Mixed}}, 0, nil
	}
	if err != nil {
		return nil, 0, err
	}
	if len(au.Channels) == 2 {
		return []track{
			{channel: model.ChannelCaller, speaker: caller, audio: au.Channels[0], rate: au.Rate},
			{channel: model.ChannelCallee, speaker: callee, audio: au.Channels[1], rate: au.Rate},
		}, au.Seconds(), nil
	}
	return []track{{channel: model.ChannelMixed, speaker: model.SpeakerUnknown, audio: au.Channels[0], rate: au.Rate}}, au.Seconds(), nil
}

func (p Pipeline) transcript(ctx context.Context, j store.Job, a *model.Analysis) error {
	done, err := p.Store.Parts(j)
	if err != nil {
		return err
	}
	var segs []model.Segment
	duration := a.DurationSec
	if a.Source == model.SourceTranscript {
		for _, us := range done {
			for _, u := range us {
				ch := model.ChannelMixed
				switch caller, callee := model.SpeakersFor(a.Meta.Direction); u.Speaker {
				case caller:
					ch = model.ChannelCaller
				case callee:
					ch = model.ChannelCallee
				}
				segs = append(segs, segment(u, u.Speaker, ch))
				duration = math.Max(duration, u.End)
			}
		}
	} else {
		ts, seconds, err := tracks(*a)
		if err != nil {
			return err
		}
		pr, err := p.Store.Profile(a.TenantID, a.ProfileID)
		if err != nil {
			return p.profileError(err)
		}
		req := transcribe.Request{Language: a.Meta.Language, Prompt: transcribe.VocabularyPrompt(pr.Vocabulary)}
		if req.Language == "" {
			req.Language = "vi"
		}
		if seconds > 0 {
			duration = seconds
		}
		for _, t := range ts {
			us, err := p.transcribeTrack(ctx, j, t, req, done)
			if err != nil {
				return err
			}
			for _, u := range us {
				segs = append(segs, segment(u, t.speaker, t.channel))
				duration = math.Max(duration, u.End)
			}
		}
	}
	sort.SliceStable(segs, func(i, k int) bool { return segs[i].Start < segs[k].Start })
	masked, values := mask(segs)
	privacy, err := p.Privacy.GetPrivacy(a.TenantID)
	if err != nil {
		return fmt.Errorf("read privacy settings: %w", err)
	}
	if privacy.RedactPII {
		segs = masked
	}
	number(segs)
	a.Segments, a.Redacted, a.DurationSec = segs, privacy.RedactPII, duration
	return p.Store.SaveTranscript(j, segs, values, duration, privacy.RedactPII)
}

func segment(u transcribe.Utterance, speaker, channel string) model.Segment {
	if speaker == "" {
		speaker = model.SpeakerUnknown
	}
	return model.Segment{Start: u.Start, End: u.End, Speaker: speaker, Channel: channel, Text: u.Text, LowConfidence: u.LowConfidence}
}

func number(segs []model.Segment) {
	for i := range segs {
		segs[i].ID = fmt.Sprintf("s%d", i+1)
	}
}

func (p Pipeline) profileError(err error) error {
	if errors.Is(err, store.ErrProfileNotFound) {
		return provider.Permanent(err)
	}
	return err
}

// transcribeTrack chép từng phần của một kênh, bỏ qua phần đã lưu ở lần chạy trước.
func (p Pipeline) transcribeTrack(ctx context.Context, j store.Job, t track, req transcribe.Request, done map[string][]transcribe.Utterance) ([]transcribe.Utterance, error) {
	send := func(key string, seconds float64, convert func(transcribe.Response) []transcribe.Utterance) ([]transcribe.Utterance, error) {
		if us, ok := done[key]; ok {
			return us, nil
		}
		if _, err := p.allowed(j.TenantID); err != nil {
			return nil, err
		}
		res, err := p.STT.Transcribe(ctx, req)
		if err != nil {
			return nil, err
		}
		us := convert(res)
		// Lưu bản chữ trước, chi phí sau: đã trả tiền thì không được làm mất kết quả.
		if err := p.Store.SavePart(j, key, us); err != nil {
			return nil, err
		}
		if seconds == 0 {
			seconds = res.Duration
		}
		return us, p.Store.AddUsage(j.TenantID, j.AnalysisID, []usage.Record{p.Prices.Transcription(p.STT.Model(), seconds)})
	}
	if t.file != "" {
		raw, err := os.ReadFile(t.file)
		if err != nil {
			return nil, err
		}
		req.Filename, req.Audio = filepath.Base(t.file), raw
		return send(t.channel+":0", 0, transcribe.Direct)
	}
	var out []transcribe.Utterance
	for i, c := range transcribe.Split(t.audio, t.rate) {
		req.Filename, req.Audio = "part.wav", c.WAV()
		us, err := send(fmt.Sprintf("%s:%d", t.channel, i), c.Seconds(), c.Utterances)
		if err != nil {
			return nil, err
		}
		out = append(out, us...)
	}
	return out, nil
}

// mask che số cá nhân theo từng kênh, vì một người có thể đọc số ngắt quãng xen với lời người kia.
func mask(segs []model.Segment) ([]model.Segment, []sensitive.Value) {
	vault := sensitive.NewVault()
	out := append([]model.Segment(nil), segs...)
	for _, ch := range []string{model.ChannelCaller, model.ChannelCallee, model.ChannelMixed} {
		var idx []int
		var texts []string
		for i, s := range segs {
			if s.Channel == ch {
				idx, texts = append(idx, i), append(texts, s.Text)
			}
		}
		for k, t := range vault.MaskAll(texts) {
			if t == "" { // cả câu là phần sau của một số đã che ở câu trước
				t = "..."
			}
			out[idx[k]].Text = t
		}
	}
	return out, vault.Values()
}

func (p Pipeline) analyze(ctx context.Context, j store.Job, a model.Analysis) error {
	pr, err := p.Store.Profile(a.TenantID, a.ProfileID)
	if err != nil {
		return p.profileError(err)
	}
	ref := model.ProfileRef{ID: pr.ID, Version: pr.Version}
	var draft analyze.Draft
	if spoken(a.Segments) {
		if _, err := p.allowed(a.TenantID); err != nil {
			return err
		}
		var used []usage.Record
		draft, used, err = p.Analyzer.Analyze(ctx, analyze.Input{
			Segments: a.Segments, Profile: pr, Direction: a.Meta.Direction, OccurredAt: a.OccurredAt, Language: a.Meta.Language,
		})
		if uerr := p.Store.AddUsage(j.TenantID, j.AnalysisID, used); uerr != nil && err == nil {
			err = uerr
		}
		if err != nil {
			return err
		}
	}
	segs, values := a.Segments, []sensitive.Value(nil)
	if a.Redacted {
		if values, err = p.Store.PersonalValues(a.TenantID, a.ID); err != nil {
			return err
		}
	} else {
		segs, values = mask(a.Segments)
	}
	return p.Store.Complete(j, verify.Check(draft, verify.Input{
		Segments: segs, Profile: pr, KnownPhones: a.Meta.KnownPhones, KnownNames: a.Meta.KnownNames, Sensitive: values, OccurredAt: a.OccurredAt,
	}), ref)
}

// spoken: có ít nhất vài từ; cuộc gọi im lặng hoàn tất ngay, không tốn tiền LLM.
func spoken(segs []model.Segment) bool {
	n := 0
	for _, s := range segs {
		n += len(strings.Fields(s.Text))
	}
	return n >= 3
}
