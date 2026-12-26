// Package evaluate chấm chất lượng Kallo AI trên bộ cuộc gọi mẫu có đáp án: tỷ lệ sai từ, giá trị sai,
// cảnh báo và tiêu chí chấm sai. Chạy bằng cmd/ai-eval.
package evaluate

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
)

// Sample là một file samples/ai/<tên>.json, đi kèm <tên>-in.wav và <tên>-out.wav.
type Sample struct {
	Name        string    `json:"-"`
	Base        string    `json:"-"` // đường dẫn không có đuôi
	Direction   string    `json:"direction"`
	OccurredAt  time.Time `json:"occurred_at"`
	KnownPhones []string  `json:"known_phones"`
	Vocabulary  []string  `json:"vocabulary"`
	Turns       []struct {
		Speaker string `json:"speaker"`
		Text    string `json:"text"`
	} `json:"turns"`
	Values []Value `json:"values"`
	Expect struct {
		Alerts   *[]string `json:"alerts"`          // phải có; không ghi = không chấm cảnh báo
		Allowed  []string  `json:"alerts_optional"` // có cũng đúng, không có cũng được
		Pass     []string  `json:"pass"`
		Fail     []string  `json:"fail"`
		MaxScore *float64  `json:"max_score"`
	} `json:"expect"`
}

type Value struct {
	Type  string `json:"type"`
	Value string `json:"value"`
}

// Load đọc các mẫu đã có ghi âm trong thư mục.
func Load(dir string) ([]Sample, error) {
	files, err := filepath.Glob(filepath.Join(dir, "*.json"))
	if err != nil {
		return nil, err
	}
	var out []Sample
	for _, f := range files {
		raw, err := os.ReadFile(f)
		if err != nil {
			return nil, err
		}
		var s Sample
		if err := json.Unmarshal(raw, &s); err != nil {
			return nil, fmt.Errorf("%s: %w", f, err)
		}
		s.Base = strings.TrimSuffix(f, ".json")
		s.Name = filepath.Base(s.Base)
		if _, err := os.Stat(s.Base + ".wav"); err != nil {
			continue
		}
		out = append(out, s)
	}
	return out, nil
}

// Score là kết quả chấm; cộng được qua nhiều mẫu.
type Score struct {
	Words, WordErrors int
	Expected, Found   int // giá trị quan trọng phải có và đã tìm đúng
	Flagged           int // giá trị sai nhưng đã đánh dấu cần xác nhận
	Unflagged         int // giá trị sai mà báo là chắc chắn: lỗi nặng nhất
	AlertsExpected    int
	AlertsFound       int
	AlertsExtra       int
	Criteria          int // tiêu chí có đáp án
	CriteriaWrong     int // chấm ngược đáp án (bỏ trống không tính là sai)
	CriteriaBlank     int
	Failed            int
	CostUSD, Seconds  float64
	AudioMinutes      float64
	Notes             []string
}

func (s *Score) Add(o Score) {
	s.Words += o.Words
	s.WordErrors += o.WordErrors
	s.Expected += o.Expected
	s.Found += o.Found
	s.Flagged += o.Flagged
	s.Unflagged += o.Unflagged
	s.AlertsExpected += o.AlertsExpected
	s.AlertsFound += o.AlertsFound
	s.AlertsExtra += o.AlertsExtra
	s.Criteria += o.Criteria
	s.CriteriaWrong += o.CriteriaWrong
	s.CriteriaBlank += o.CriteriaBlank
	s.Failed += o.Failed
	s.CostUSD += o.CostUSD
	s.Seconds += o.Seconds
	s.AudioMinutes += o.AudioMinutes
	s.Notes = append(s.Notes, o.Notes...)
}

// WER là tỷ lệ sai từ (%).
func (s Score) WER() float64 {
	if s.Words == 0 {
		return 0
	}
	return 100 * float64(s.WordErrors) / float64(s.Words)
}

var (
	reWord   = regexp.MustCompile(`[\p{L}\p{N}]+`)
	reNumber = regexp.MustCompile(`^(\d+|không|một|mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|tám|chín|mười|mươi|trăm|nghìn|ngàn|triệu|tỷ|phần)$`)
)

// words bỏ dấu câu và chữ số, vì "10%" và "mười phần trăm" đều đúng. Số liệu được chấm riêng ở Values.
func words(s string) []string {
	var out []string
	for _, w := range reWord.FindAllString(strings.ToLower(s), -1) {
		if !reNumber.MatchString(w) {
			out = append(out, w)
		}
	}
	return out
}

// distance là số từ phải thêm, bớt, thay để a thành b.
func distance(a, b []string) int {
	row := make([]int, len(b)+1)
	for j := range row {
		row[j] = j
	}
	for i := 1; i <= len(a); i++ {
		prev := row[0]
		row[0] = i
		for j := 1; j <= len(b); j++ {
			cost := prev
			if a[i-1] != b[j-1] {
				cost++
			}
			prev, row[j] = row[j], min(cost, row[j]+1, row[j-1]+1)
		}
	}
	return row[len(b)]
}

// Grade chấm một kết quả đã hiện đầy đủ số cá nhân.
func Grade(s Sample, r model.Result) Score {
	var out Score
	note := func(format string, a ...any) {
		out.Notes = append(out.Notes, s.Name+": "+fmt.Sprintf(format, a...))
	}
	// LLM hỏng thì bản chữ vẫn chấm được; chưa có bản chữ thì không tính, tránh ra tỷ lệ sai giả.
	if len(r.Segments) > 0 || r.Status == model.StatusDone {
		for _, who := range []string{model.SpeakerAgent, model.SpeakerCustomer} {
			var want, got []string
			for _, t := range s.Turns {
				if t.Speaker == who {
					want = append(want, words(t.Text)...)
				}
			}
			for _, g := range r.Segments {
				if g.Speaker == who {
					got = append(got, words(g.Text)...)
				}
			}
			out.Words += len(want)
			out.WordErrors += distance(want, got)
		}
	}
	if r.Status != model.StatusDone {
		out.Failed = 1
		note("không hoàn tất: %s", r.Error)
		return out
	}

	want := map[string]bool{}
	for _, v := range s.Values {
		want[v.Type+" "+v.Value] = true
	}
	out.Expected = len(want)
	for _, e := range r.Entities {
		if e.Type == model.EntityName { // tên người chưa có đáp án
			continue
		}
		k := e.Type + " " + e.Value
		switch {
		case want[k]:
			out.Found++
			delete(want, k)
		case e.Status == model.Verified:
			out.Unflagged++
			note("SAI MÀ KHÔNG CẢNH BÁO %s", k)
		default:
			out.Flagged++
			note("giá trị sai, đã cảnh báo: %s", k)
		}
	}
	for _, k := range keys(want) {
		note("bỏ sót %s", k)
	}

	if s.Expect.Alerts != nil {
		wantAlerts := map[string]bool{}
		for _, a := range *s.Expect.Alerts {
			wantAlerts[a] = true
		}
		out.AlertsExpected = len(wantAlerts)
		seen := map[string]bool{}
		for _, a := range r.Alerts {
			if seen[a.Type] {
				continue
			}
			seen[a.Type] = true
			if wantAlerts[a.Type] {
				out.AlertsFound++
				delete(wantAlerts, a.Type)
			} else if !slices.Contains(s.Expect.Allowed, a.Type) {
				out.AlertsExtra++
				note("cảnh báo thừa %s: %s", a.Type, a.Reason)
			}
		}
		for _, k := range keys(wantAlerts) {
			note("bỏ sót cảnh báo %s", k)
		}
	}
	for _, g := range []struct {
		keys []string
		want string
	}{{s.Expect.Pass, model.Pass}, {s.Expect.Fail, model.Fail}} {
		for _, key := range g.keys {
			out.Criteria++
			for _, c := range r.Scorecard {
				if c.Key != key || c.Result == g.want {
					continue
				}
				if c.Result == model.InsufficientData {
					out.CriteriaBlank++
				} else {
					out.CriteriaWrong++
					note("tiêu chí %s chấm %s, đáp án %s: %s", key, c.Result, g.want, c.Reason)
				}
			}
		}
	}
	if m := s.Expect.MaxScore; m != nil && r.Score != nil && *r.Score > *m {
		out.CriteriaWrong++
		note("điểm %.1f cao hơn mức tối đa %.1f", *r.Score, *m)
	}
	return out
}

func keys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}
