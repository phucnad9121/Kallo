// Package transcribe chuyển ghi âm thành câu chữ có mốc giây: bỏ im lặng, chia đoạn dài, gọi dịch vụ
// speech-to-text và quy mốc giây về đúng ghi âm gốc.
package transcribe

import (
	"context"
	"math"
	"regexp"
	"strings"
	"unicode"
)

// Utterance là một câu đã quy về mốc giây của ghi âm gốc.
type Utterance struct {
	Start         float64 `json:"start"`
	End           float64 `json:"end"`
	Text          string  `json:"text"`
	LowConfidence bool    `json:"low_confidence,omitempty"`
	Speaker       string  `json:"speaker,omitempty"` // chỉ có khi bản chữ được gửi sẵn kèm người nói
}

// Request là một lần gửi âm thanh.
type Request struct {
	Filename string
	Audio    []byte
	Language string
	Prompt   string // từ vựng gợi ý
}

// Response là kết quả thô, mốc giây tính theo âm thanh đã gửi.
type Response struct {
	Duration float64
	Segments []RawSegment
	Words    []RawWord
}

type RawSegment struct {
	Start            float64 `json:"start"`
	End              float64 `json:"end"`
	Text             string  `json:"text"`
	AvgLogprob       float64 `json:"avg_logprob"`
	NoSpeechProb     float64 `json:"no_speech_prob"`
	CompressionRatio float64 `json:"compression_ratio"`
}

type RawWord struct {
	Word  string  `json:"word"`
	Start float64 `json:"start"`
	End   float64 `json:"end"`
}

// Transcriber là dịch vụ speech-to-text; thay nhà cung cấp bằng cách cài đặt interface này.
type Transcriber interface {
	Transcribe(ctx context.Context, req Request) (Response, error)
	Model() string
}

// lowConfidenceLogprob là ngưỡng gợi ý của nhà cung cấp, cần chỉnh lại theo bộ mẫu.
const lowConfidenceLogprob = -0.5

// minSplitGap: khoảng im lặng gốc (đã trừ phần đệm) từ mức này trở lên thì tách câu.
const minSplitGap = 0.5

// Câu Whisper hay bịa ở đoạn không có tiếng nói (học từ phụ đề video).
var reInvented = regexp.MustCompile(`(?i)(?:subscribe|đăng ký kênh|ghiền mì gõ|theo dõi (?:và )?hẹn gặp lại|hẹn gặp lại các bạn trong (?:những )?video|phụ đề (?:được thực hiện )?bởi)`)

func invented(s RawSegment) bool {
	return strings.TrimSpace(s.Text) == "" || (s.NoSpeechProb > 0.6 && s.AvgLogprob < -0.7) || reInvented.MatchString(s.Text)
}

// Utterances quy kết quả thô về mốc giây gốc. Một câu trải qua hai đoạn nói cách xa nhau được tách ra,
// nếu không bấm vào câu sẽ nghe phải khoảng im lặng.
func (c Chunk) Utterances(r Response) []Utterance {
	var out []Utterance
	w := 0
	for _, s := range r.Segments {
		var words []RawWord
		for w < len(r.Words) && (r.Words[w].Start+r.Words[w].End)/2 < s.End {
			words = append(words, r.Words[w])
			w++
		}
		if invented(s) {
			continue
		}
		low := s.AvgLogprob <= lowConfidenceLogprob || s.CompressionRatio > 2.4
		emit := func(from, to float64, a, b int, text string) {
			u := Utterance{Start: c.toSource(from, a), End: c.toSource(to, b), Text: strings.TrimSpace(text), LowConfidence: low}
			if u.End < u.Start {
				u.End = u.Start
			}
			out = append(out, u)
		}
		tokens := strings.Fields(s.Text)
		times := alignTokens(tokens, words)
		if times == nil {
			emit(s.Start, s.End, c.pieceAt(s.Start), c.pieceAt(s.End), s.Text)
			continue
		}
		begin, from := 0, c.pieceOf(times[0])
		for _, cut := range c.cuts(tokens, times) {
			// Một, hai chữ đầu câu rơi về đoạn trước là do lệch mốc, không phải câu riêng.
			if begin == 0 && cut.at <= 2 && !strings.ContainsAny(tokens[cut.at-1], ".?!,") {
				from = cut.after
				continue
			}
			emit(times[begin].Start, times[cut.at-1].End, from, cut.before, strings.Join(tokens[begin:cut.at], " "))
			begin, from = cut.at, cut.after
		}
		emit(times[begin].Start, times[len(times)-1].End, from, c.pieceOf(times[len(times)-1]), strings.Join(tokens[begin:], " "))
	}
	return out
}

// pieceOf xếp một từ vào đoạn nói. Whisper hay đặt mốc đầu của từ quá sớm (ngay sau từ trước, nằm trong
// khoảng lặng) nên lấy điểm gần cuối từ.
func (c Chunk) pieceOf(w RawWord) int { return c.pieceAt(w.Start + 0.8*(w.End-w.Start)) }

// cut: tách câu trước chữ thứ at, từ đoạn nói before sang đoạn after.
type cut struct{ at, before, after int }

// cuts tìm chỗ tách câu ở khoảng im lặng dài. Mốc của từ lệch vài phần mười giây, nên chỗ tách được dời
// về dấu câu gần nhất trong phạm vi hai chữ.
func (c Chunk) cuts(tokens []string, times []RawWord) []cut {
	var out []cut
	last := 0
	for i := 1; i < len(tokens); i++ {
		a, b := c.pieceOf(times[i-1]), c.pieceOf(times[i])
		if a >= b || c.pieces[b].src-c.pieces[a].src-c.pieces[a].dur < minSplitGap {
			continue
		}
		best, score := i, 0.0
		for j := max(last+1, i-2); j <= min(len(tokens)-1, i+2); j++ {
			s := 0.0
			if strings.ContainsAny(tokens[j-1][len(tokens[j-1])-1:], ".?!") {
				s = 10
			} else if strings.HasSuffix(tokens[j-1], ",") {
				s = 5
			}
			if s > 0 {
				s -= math.Abs(float64(j - i))
			}
			if s > score {
				best, score = j, s
			}
		}
		if best <= last {
			continue
		}
		out = append(out, cut{best, a, b})
		last = best
	}
	return out
}

// alignTokens gán thời gian cho từng chữ của câu (có dấu câu) từ danh sách từ (không dấu câu). Hai bên có
// thể tách từ khác nhau ("0903 456 281" là một hay ba từ) nên căn theo vị trí ký tự chữ và số.
func alignTokens(tokens []string, words []RawWord) []RawWord {
	size := func(s string) (n int) {
		for _, r := range s {
			if unicode.IsLetter(r) || unicode.IsDigit(r) {
				n++
			}
		}
		return n
	}
	var totalT, totalW int
	for _, t := range tokens {
		totalT += size(t)
	}
	for _, w := range words {
		totalW += size(w.Word)
	}
	if totalT == 0 || totalW == 0 {
		return nil
	}
	scale := float64(totalW) / float64(totalT)
	wordAt := func(pos float64) RawWord {
		sum := 0.0
		for _, w := range words {
			if sum += float64(size(w.Word)); pos < sum {
				return w
			}
		}
		return words[len(words)-1]
	}
	out := make([]RawWord, len(tokens))
	pos := 0
	for i, t := range tokens {
		n := max(1, size(t))
		first, last := wordAt((float64(pos)+0.5)*scale), wordAt((float64(pos+n)-0.5)*scale)
		out[i] = RawWord{Word: t, Start: first.Start, End: last.End}
		pos += size(t)
	}
	return out
}

// Direct dùng khi không giải mã được file (mp3, m4a...): giữ nguyên mốc giây của nhà cung cấp.
func Direct(r Response) []Utterance {
	var out []Utterance
	for _, s := range r.Segments {
		if invented(s) {
			continue
		}
		round := func(v float64) float64 { return math.Round(v*100) / 100 }
		out = append(out, Utterance{Start: round(s.Start), End: round(s.End), Text: strings.TrimSpace(s.Text), LowConfidence: s.AvgLogprob <= lowConfidenceLogprob})
	}
	return out
}

// VocabularyPrompt ghép từ vựng của hồ sơ thành lời gợi ý, cắt để không vượt 224 token.
func VocabularyPrompt(words []string) string {
	var b strings.Builder
	for _, w := range words {
		w = strings.TrimSpace(w)
		if w == "" {
			continue
		}
		if b.Len()+len(w)+2 > 420 {
			break
		}
		if b.Len() > 0 {
			b.WriteString(", ")
		}
		b.WriteString(w)
	}
	return b.String()
}
