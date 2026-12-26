package transcribe

import (
	"math"
	"sort"
)

const (
	frameSec   = 0.03 // khung đo năng lượng
	padSec     = 0.25 // giữ thêm trước và sau tiếng nói để không cụt phụ âm
	joinGapSec = 0.70 // im lặng ngắn hơn mức này thuộc cùng một đoạn nói
	spacerSec  = 0.40 // khoảng lặng chèn giữa hai đoạn nói khi ghép
	minVoiced  = 0.09 // tiếng động ngắn hơn mức này bị bỏ

	// MaxChunkSeconds giữ mỗi lần gửi dưới giới hạn 25 MB, kể cả âm thanh 16 kHz.
	MaxChunkSeconds = 600.0
)

type span struct{ from, to int } // chỉ số mẫu [from, to)

// findSpeech tìm các đoạn có tiếng nói theo năng lượng, ngưỡng tự chỉnh theo nền nhiễu của kênh.
func findSpeech(s []int16, rate int) []span {
	frame := int(frameSec * float64(rate))
	if frame == 0 || len(s) < frame {
		return nil
	}
	levels := make([]float64, 0, len(s)/frame)
	for i := 0; i+frame <= len(s); i += frame {
		var sum float64
		for _, v := range s[i : i+frame] {
			sum += float64(v) * float64(v)
		}
		levels = append(levels, math.Sqrt(sum/float64(frame)))
	}
	sorted := append([]float64(nil), levels...)
	sort.Float64s(sorted)
	noise, loud := sorted[len(sorted)/10], sorted[len(sorted)*95/100]
	// Ít nhất 90 (khoảng -51 dBFS); không vượt 1/5 mức to để không bỏ người nói nhỏ trên nền ồn.
	threshold := math.Max(90, math.Min(noise*3, loud/5))

	var out []span
	pad, gap := int(padSec*float64(rate)), int(joinGapSec*float64(rate))
	for i := 0; i < len(levels); {
		if levels[i] < threshold {
			i++
			continue
		}
		j := i
		for j < len(levels) && levels[j] >= threshold {
			j++
		}
		from, to := i*frame, j*frame
		if n := len(out); n > 0 && from-out[n-1].to < gap {
			out[n-1].to = to
		} else {
			out = append(out, span{from, to})
		}
		i = j
	}
	kept := out[:0]
	for _, r := range out {
		if float64(r.to-r.from) < minVoiced*float64(rate) {
			continue
		}
		r.from, r.to = max(0, r.from-pad), min(len(s), r.to+pad)
		if n := len(kept); n > 0 && r.from <= kept[n-1].to {
			kept[n-1].to = r.to
		} else {
			kept = append(kept, r)
		}
	}
	return kept
}

// piece ánh xạ một đoạn trong âm thanh đã ghép về vị trí trong ghi âm gốc (giây).
type piece struct{ out, src, dur float64 }

// Chunk là phần âm thanh gửi đi một lần: chỉ gồm tiếng nói, kèm ánh xạ về mốc giây gốc.
type Chunk struct {
	Samples []int16
	Rate    int
	pieces  []piece
}

// Seconds trả thời lượng thực gửi đi.
func (c Chunk) Seconds() float64 { return float64(len(c.Samples)) / float64(c.Rate) }

// WAV mã hóa phần âm thanh để gửi.
func (c Chunk) WAV() []byte { return EncodeWAV(c.Samples, c.Rate) }

// Split bỏ im lặng rồi chia một kênh thành các phần không dài quá MaxChunkSeconds. Kênh không có tiếng
// nói trả danh sách rỗng: không tốn tiền và Whisper không có cơ hội bịa chữ.
func Split(samples []int16, rate int) []Chunk { return split(samples, rate, MaxChunkSeconds) }

func split(samples []int16, rate int, maxSec float64) []Chunk {
	limit := int(maxSec * float64(rate))
	spacer := make([]int16, int(spacerSec*float64(rate)))
	var out []Chunk
	cur := Chunk{Rate: rate}
	flush := func() {
		if len(cur.pieces) > 0 {
			out = append(out, cur)
		}
		cur = Chunk{Rate: rate}
	}
	add := func(r span) {
		if len(cur.Samples) > 0 {
			cur.Samples = append(cur.Samples, spacer...)
		}
		cur.pieces = append(cur.pieces, piece{
			out: float64(len(cur.Samples)) / float64(rate), src: float64(r.from) / float64(rate), dur: float64(r.to-r.from) / float64(rate),
		})
		cur.Samples = append(cur.Samples, samples[r.from:r.to]...)
	}
	for _, r := range findSpeech(samples, rate) {
		if len(cur.Samples) > 0 && len(cur.Samples)+len(spacer)+r.to-r.from > limit {
			flush()
		}
		for r.to-r.from > limit { // nói liền một mạch dài hơn giới hạn
			add(span{r.from, r.from + limit})
			flush()
			r.from += limit
		}
		if r.to > r.from {
			add(r)
		}
	}
	flush()
	return out
}

// pieceAt trả chỉ số đoạn chứa mốc t của âm thanh đã ghép; rơi vào khoảng chèn thì lấy đoạn gần hơn.
func (c Chunk) pieceAt(t float64) int {
	best, dist := 0, math.Inf(1)
	for i, p := range c.pieces {
		d := math.Max(p.out-t, t-(p.out+p.dur))
		if d <= 0 {
			return i
		}
		if d < dist {
			best, dist = i, d
		}
	}
	return best
}

func (c Chunk) toSource(t float64, i int) float64 {
	p := c.pieces[i]
	return math.Round((p.src+math.Max(0, math.Min(p.dur, t-p.out)))*100) / 100
}
