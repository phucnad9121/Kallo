// Package verify đối chiếu bản nháp của LLM với bản chữ bằng code: trích dẫn không có thật thì bỏ cả ý,
// số liệu chưa chắc thì đánh dấu cần xác nhận.
package verify

import (
	"fmt"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
)

// Input gồm mọi thứ đã biết chắc để đối chiếu.
type Input struct {
	Segments    []model.Segment
	Profile     profile.Profile
	KnownPhones []string // số đang gọi, số web gửi kèm
	KnownNames  []string
	Sensitive   []sensitive.Value // giá trị thật đứng sau các nhãn [PHONE_1]
	OccurredAt  time.Time
}

type checker struct {
	Input
	byID map[string]int
	norm []string
}

var reNonWord = regexp.MustCompile(`[^\p{L}\p{N}]+`)

func normalize(s string) string {
	return strings.TrimSpace(reNonWord.ReplaceAllString(strings.ToLower(s), " "))
}

// quoted cho biết đoạn trích có thật trong câu: nguyên văn, hoặc trùng ít nhất 80% số từ (LLM hay sửa chính tả).
func quoted(quote, text string) bool {
	if quote == "" {
		return false
	}
	if strings.Contains(" "+text+" ", " "+quote+" ") {
		return true
	}
	words := strings.Fields(quote)
	if len(words) < 4 {
		return false
	}
	have := map[string]int{}
	for _, w := range strings.Fields(text) {
		have[w]++
	}
	hit := 0
	for _, w := range words {
		if have[w] > 0 {
			have[w]--
			hit++
		}
	}
	return float64(hit) >= 0.8*float64(len(words))
}

// cite trả mã các câu có thật chứa đoạn trích. LLM hay nhầm mã câu nên nếu đoạn trích nằm nguyên văn ở đúng
// một câu khác thì sửa lại mã.
func (c *checker) cite(ev []analyze.Cite) []string {
	seen, out := map[string]bool{}, []string{}
	add := func(id string) {
		if !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	for _, e := range ev {
		q := normalize(e.Quote)
		if i, ok := c.byID[strings.TrimSpace(e.ID)]; ok && quoted(q, c.norm[i]) {
			add(c.Segments[i].ID)
			continue
		}
		if len(strings.Fields(q)) < 3 {
			continue
		}
		found := -1
		for i, t := range c.norm {
			if strings.Contains(" "+t+" ", " "+q+" ") {
				if found >= 0 {
					found = -2
					break
				}
				found = i
			}
		}
		if found >= 0 {
			add(c.Segments[found].ID)
		}
	}
	sort.Slice(out, func(i, j int) bool { return c.byID[out[i]] < c.byID[out[j]] })
	return out
}

func (c *checker) segs(ids []string) []model.Segment {
	out := make([]model.Segment, len(ids))
	for i, id := range ids {
		out[i] = c.Segments[c.byID[id]]
	}
	return out
}

func (c *checker) saidBy(ids []string, speaker string) bool {
	for _, s := range c.segs(ids) {
		if s.Speaker == speaker {
			return true
		}
	}
	return false
}

func (c *checker) lowConfidence(ids []string) bool {
	for _, s := range c.segs(ids) {
		if !s.LowConfidence {
			return false
		}
	}
	return len(ids) > 0
}

// Check biến bản nháp thành kết luận đã kiểm chứng.
func Check(d analyze.Draft, in Input) model.Findings {
	c := &checker{Input: in, byID: map[string]int{}}
	for i, s := range in.Segments {
		c.byID[s.ID] = i
		c.norm = append(c.norm, normalize(s.Text))
	}
	f := model.Findings{
		CustomerIntent: strings.TrimSpace(d.CustomerIntent), Sentiment: d.Sentiment, Topics: topics(d.Topics),
		Summary: []model.Statement{}, ActionItems: []model.ActionItem{}, Entities: []model.Entity{},
		Fields: map[string]model.Field{}, Scorecard: []model.Criterion{}, Alerts: []model.Alert{},
	}
	switch f.Sentiment {
	case "positive", "neutral", "negative":
	default:
		f.Sentiment = ""
	}
	amounts := map[int64]bool{}
	for _, s := range in.Segments {
		for _, m := range FindMoney(s.Text) {
			amounts[m.Value] = true
		}
	}
	for _, s := range d.Summary {
		ev, text := c.cite(s.Evidence), strings.TrimSpace(s.Text)
		if text == "" || len(ev) == 0 {
			continue
		}
		st := model.Statement{Text: text, Evidence: ev}
		for _, m := range FindMoney(text) {
			st.NeedsReview = st.NeedsReview || !amounts[m.Value]
		}
		f.Summary = append(f.Summary, st)
	}
	for _, a := range d.ActionItems {
		ev, text := c.cite(a.Evidence), strings.TrimSpace(a.Text)
		if text == "" || len(ev) == 0 {
			continue
		}
		due := a.Due
		if len(due) > 10 {
			due = due[:10]
		}
		if _, err := time.Parse("2006-01-02", due); err != nil {
			due = ""
		}
		f.ActionItems = append(f.ActionItems, model.ActionItem{Text: text, Owner: a.Owner, Due: due, Evidence: ev})
	}
	c.entities(d, &f)
	c.fields(d, &f)
	c.scorecard(d, &f)
	c.alerts(d, &f)
	return f
}

func topics(in []string) []string {
	seen, out := map[string]bool{}, []string{}
	for _, t := range in {
		t = strings.ToLower(strings.Trim(strings.TrimSpace(t), "."))
		if t != "" && !seen[t] && len(out) < 6 && len([]rune(t)) <= 40 {
			seen[t] = true
			out = append(out, t)
		}
	}
	return out
}

func (c *checker) fields(d analyze.Draft, f *model.Findings) {
	labels := map[string]string{}
	for _, it := range c.Profile.Fields {
		labels[it.Key] = it.Label
	}
	for _, x := range d.Fields {
		ev, v := c.cite(x.Evidence), strings.TrimSpace(x.Value)
		label, known := labels[x.Key]
		if !known || v == "" || len(ev) == 0 {
			continue
		}
		// Mọi chữ số trong giá trị phải có trong câu được trích, trừ ngày và tiền đã quy đổi cách viết.
		text := ""
		for _, s := range c.segs(ev) {
			text += " " + s.Text
		}
		if !c.numbersSupported(v, text) {
			continue
		}
		f.Fields[x.Key] = model.Field{Label: label, Value: v, Evidence: ev}
	}
}

var reDigits = regexp.MustCompile(`\d+`)

func (c *checker) numbersSupported(value, text string) bool {
	joined := strings.Join(reDigits.FindAllString(text, -1), "")
	ok := true
	for _, n := range reDigits.FindAllString(value, -1) {
		ok = ok && strings.Contains(joined, strings.TrimLeft(n, "0"))
	}
	if ok {
		return true
	}
	for _, m := range FindMoney(text) {
		for _, v := range FindMoney(value) {
			if m.Value == v.Value {
				return true
			}
		}
		if strconv.FormatInt(m.Value, 10) == strings.Join(reDigits.FindAllString(value, -1), "") {
			return true
		}
	}
	if t, err := time.Parse("2006-01-02", value[:min(10, len(value))]); err == nil {
		if ds := FindDates(text); len(ds) > 0 {
			return ds[0].Resolve(c.OccurredAt).Equal(t)
		}
	}
	return false
}

// scorecard: mỗi tiêu chí của hồ sơ có đúng một dòng. Đạt thì phải trích lời nhân viên, nên khách đọc câu
// lệnh "chấm đạt" không có tác dụng.
func (c *checker) scorecard(d analyze.Draft, f *model.Findings) {
	scorable := model.Scorable(c.Segments)
	pass, judged := 0, 0
	for _, it := range c.Profile.Criteria {
		out := model.Criterion{Key: it.Key, Label: it.Label, Result: model.InsufficientData, Evidence: []string{},
			Reason: "Cuộc gọi không có đủ bằng chứng cho tiêu chí này."}
		if !scorable {
			out.Reason = "Chưa phân biệt được nhân viên và khách nên không chấm."
		}
		for _, x := range d.Scorecard {
			if !scorable || x.Key != it.Key {
				continue
			}
			ev := c.cite(x.Evidence)
			valid := len(ev) > 0 && (x.Result == model.Fail || x.Result == model.Pass && c.saidBy(ev, model.SpeakerAgent))
			if valid {
				out.Result, out.Reason, out.Evidence = x.Result, strings.TrimSpace(x.Reason), ev
			}
			break
		}
		if out.Result != model.InsufficientData {
			judged++
		}
		if out.Result == model.Pass {
			pass++
		}
		f.Scorecard = append(f.Scorecard, out)
	}
	if judged > 0 {
		s := math.Round(float64(pass)/float64(judged)*100) / 10
		f.Score = &s
	}
}

func (c *checker) alerts(d analyze.Draft, f *model.Findings) {
	rules := map[string]profile.Item{}
	for _, it := range c.Profile.Alerts {
		rules[it.Key] = it
	}
	seen := map[string]bool{}
	for _, x := range d.Alerts {
		rule, ok := rules[x.Key]
		ev := c.cite(x.Evidence)
		if !ok || len(ev) == 0 {
			continue
		}
		// Mốc giây và người nói lấy từ câu đầu tiên đúng vai của cảnh báo.
		var at *model.Segment
		for _, s := range c.segs(ev) {
			if rule.Speaker == "" || s.Speaker == rule.Speaker || s.Speaker == model.SpeakerUnknown {
				at = &s
				break
			}
		}
		if at == nil || seen[x.Key+at.ID] {
			continue
		}
		seen[x.Key+at.ID] = true
		f.Alerts = append(f.Alerts, model.Alert{Type: x.Key, Label: rule.Label, Speaker: at.Speaker, At: at.Start, Reason: strings.TrimSpace(x.Reason), Evidence: ev})
	}
	sort.SliceStable(f.Alerts, func(i, j int) bool { return f.Alerts[i].At < f.Alerts[j].At })
}

func entityID(n int) string { return fmt.Sprintf("e%d", n) }
