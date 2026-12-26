package transcribe

import (
	"context"
	"errors"
	"math"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
)

const rate = 8000

// tone tạo ghi âm: mỗi cặp (từ giây, tới giây) là một đoạn có tiếng, phần còn lại im lặng.
func tone(total float64, voiced ...[2]float64) []int16 {
	s := make([]int16, int(total*rate))
	for _, v := range voiced {
		for i := int(v[0] * rate); i < int(v[1]*rate); i++ {
			s[i] = int16(6000 * math.Sin(float64(i)*0.3))
		}
	}
	return s
}

func near(a, b float64) bool { return math.Abs(a-b) < 0.06 }

func TestSplitDropsSilenceAndKeepsOriginalTime(t *testing.T) {
	chunks := Split(tone(60, [2]float64{5, 7}, [2]float64{40, 43}), rate)
	if len(chunks) != 1 {
		t.Fatalf("muốn 1 phần, có %d", len(chunks))
	}
	c := chunks[0]
	// 2s + 3s tiếng nói, 4 lần đệm 0,25s, một khoảng chèn 0,4s.
	if math.Abs(c.Seconds()-6.4) > 0.15 { // sai số do làm tròn theo khung 30 ms
		t.Fatalf("thời lượng gửi %.2f, muốn khoảng 6.4", c.Seconds())
	}
	// Câu thứ hai bắt đầu ở 2,5 + 0,4 + 0,25 giây của âm thanh đã ghép, tức giây 40 của ghi âm gốc.
	us := c.Utterances(Response{Segments: []RawSegment{{Start: 0.25, End: 2.25, Text: "xin chào"}, {Start: 3.15, End: 6.15, Text: "tạm biệt"}}})
	if len(us) != 2 || !near(us[0].Start, 5) || !near(us[0].End, 7) || !near(us[1].Start, 40) || !near(us[1].End, 43) {
		t.Fatalf("mốc giây sai: %+v", us)
	}
}

func TestUtteranceAcrossSilenceIsSplit(t *testing.T) {
	c := Split(tone(60, [2]float64{5, 7}, [2]float64{40, 43}), rate)[0]
	us := c.Utterances(Response{
		Segments: []RawSegment{{Start: 0.25, End: 6, Text: "Dạ vâng. Thứ bảy nhé"}},
		Words: []RawWord{
			{"Dạ vâng", 0.3, 3.1}, {"Thứ", 3.2, 3.6}, {"bảy", 3.6, 4}, {"nhé", 4, 4.5}, // nhà cung cấp gộp hai chữ đầu
		},
	})
	if len(us) != 2 || us[0].Text != "Dạ vâng." || us[1].Text != "Thứ bảy nhé" || !near(us[1].Start, 40.05) {
		t.Fatalf("phải tách làm hai câu: %+v", us)
	}
}

func TestSilentChannelCostsNothing(t *testing.T) {
	if c := Split(make([]int16, 30*rate), rate); len(c) != 0 {
		t.Fatalf("kênh im lặng không được gửi đi, có %d phần", len(c))
	}
}

func TestLongRecordingIsChunked(t *testing.T) {
	s := tone(100, [2]float64{0, 25}, [2]float64{30, 50}, [2]float64{60, 95})
	chunks := split(s, rate, 30)
	if len(chunks) != 4 {
		t.Fatalf("muốn 4 phần, có %d", len(chunks))
	}
	for i, c := range chunks {
		if c.Seconds() > 30.01 {
			t.Fatalf("phần %d dài %.1fs, vượt giới hạn", i, c.Seconds())
		}
	}
	last := chunks[3]
	if us := last.Utterances(Response{Segments: []RawSegment{{Start: 0, End: 1, Text: "cuối"}}}); !near(us[0].Start, 89.75) {
		t.Fatalf("mốc giây phần cuối sai: %+v", us)
	}
}

func TestInventedAndUncertainSegments(t *testing.T) {
	c := Split(tone(10, [2]float64{0, 9}), rate)[0]
	us := c.Utterances(Response{Segments: []RawSegment{
		{Start: 0, End: 1, Text: "Hãy subscribe cho kênh Ghiền Mì Gõ"},
		{Start: 1, End: 2, Text: "ờ", NoSpeechProb: 0.9, AvgLogprob: -1},
		{Start: 2, End: 3, Text: "giá bốn triệu tám", AvgLogprob: -0.5},
		{Start: 3, End: 4, Text: "vâng ạ", AvgLogprob: -0.2},
	}})
	if len(us) != 2 || !us[0].LowConfidence || us[1].LowConfidence {
		t.Fatalf("got %+v", us)
	}
}

func TestWAVRoundTripAndStereo(t *testing.T) {
	a, err := ParseWAV(EncodeWAV([]int16{1, -2, 3}, rate))
	if err != nil || a.Rate != rate || len(a.Channels) != 1 || a.Channels[0][1] != -2 {
		t.Fatalf("%v %+v", err, a)
	}
	st := EncodeWAV([]int16{1, 10, 2, 20}, rate)
	st[22] = 2 // hai kênh xen kẽ
	if a, err = ParseWAV(st); err != nil || len(a.Channels) != 2 || a.Channels[0][1] != 2 || a.Channels[1][1] != 20 {
		t.Fatalf("%v %+v", err, a)
	}
	if _, err := ParseWAV([]byte("ID3 not a wav file")); !errors.Is(err, ErrNotPCM) {
		t.Fatalf("muốn ErrNotPCM, got %v", err)
	}
}

func TestClientErrors(t *testing.T) {
	status := http.StatusTooManyRequests
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.FormValue("prompt") != "soi da" || len(r.MultipartForm.Value["timestamp_granularities[]"]) != 2 {
			t.Errorf("thiếu tham số: %+v", r.MultipartForm.Value)
		}
		w.Header().Set("Retry-After", "7.5")
		w.WriteHeader(status)
	}))
	defer srv.Close()
	c := NewClient(srv.URL, "k", "")
	_, err := c.Transcribe(context.Background(), Request{Filename: "a.wav", Prompt: "soi da"})
	if provider.IsPermanent(err) || provider.RetryAfter(err) != 7500*time.Millisecond {
		t.Fatalf("429 phải thử lại sau 7,5s: %v", err)
	}
	status = http.StatusUnauthorized
	if _, err = c.Transcribe(context.Background(), Request{Prompt: "soi da"}); !provider.IsPermanent(err) {
		t.Fatalf("401 không được thử lại: %v", err)
	}
}

// Mốc của chữ đầu câu lệch về đoạn nói trước: không được tách riêng chữ đó.
func TestDriftedFirstWordStaysWithSentence(t *testing.T) {
	c := Split(tone(60, [2]float64{5, 7}, [2]float64{40, 43}), rate)[0]
	us := c.Utterances(Response{
		Segments: []RawSegment{{Start: 1.8, End: 6, Text: "12 triệu một năm hả?"}},
		Words:    []RawWord{{"12", 1.8, 2.2}, {"triệu", 2.6, 3.5}, {"một", 3.5, 4}, {"năm", 4, 4.5}, {"hả", 4.5, 5}},
	})
	if len(us) != 1 || us[0].Text != "12 triệu một năm hả?" || us[0].Start < 39.7 {
		t.Fatalf("got %+v", us)
	}
}

func TestSelfHostedModelGetsMoreTime(t *testing.T) {
	groq, local := NewClient("", "k", ""), NewClient("http://localhost:9100/v1", "k", "m")
	if groq.HTTP.Timeout.Seconds() >= MaxChunkSeconds || local.HTTP.Timeout.Seconds() <= MaxChunkSeconds {
		t.Errorf("groq %v, tự chạy %v", groq.HTTP.Timeout, local.HTTP.Timeout)
	}
}
