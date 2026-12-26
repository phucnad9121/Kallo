// Package review ghép phần người dùng sửa với bản gốc của AI, và quyết định số cá nhân được hiện hay che
// trong kết quả trả ra ngoài. Bản gốc không bao giờ bị ghi đè.
package review

import (
	"errors"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
)

// Patch là thân PATCH /ai/analyses/{id}/review; phần không gửi thì giữ nguyên.
type Patch struct {
	Reset       bool                `json:"reset"` // bỏ mọi phần đã sửa trước khi áp phần còn lại
	Summary     *[]string           `json:"summary"`
	ActionItems *[]model.ActionItem `json:"action_items"`
	Entities    []EntityPatch       `json:"entities"`
	Fields      map[string]string   `json:"fields"`
	Segments    []SegmentPatch      `json:"segments"`
}

// EntityPatch xác nhận một giá trị; có Value thì đồng thời sửa.
type EntityPatch struct {
	ID    string  `json:"id"`
	Value *string `json:"value"`
}

type SegmentPatch struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

// ErrInvalid bọc mọi lỗi do dữ liệu gửi lên.
var ErrInvalid = errors.New("invalid review")

func invalid(format string, a ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalid, fmt.Sprintf(format, a...))
}

const maxText = 2000

type entry struct {
	key    string
	entity model.Entity
}

// entries liệt kê giá trị trong bản gốc, kèm những giá trị người dùng đã xác nhận mà lần chạy lại không còn
// tìm thấy (mã r1, r2...), để phần đã sửa không biến mất.
func entries(a model.Analysis) []entry {
	var out []entry
	seen := map[string]bool{}
	if a.Findings != nil {
		for _, e := range a.Findings.Entities {
			k := e.Type + "|" + e.Value
			seen[k] = true
			out = append(out, entry{k, e})
		}
	}
	if a.Review != nil {
		var missing []string
		for k := range a.Review.Entities {
			if !seen[k] {
				missing = append(missing, k)
			}
		}
		sort.Strings(missing)
		for i, k := range missing {
			r := a.Review.Entities[k]
			out = append(out, entry{k, model.Entity{ID: fmt.Sprintf("r%d", i+1), Type: r.Type, Value: r.Original, Unit: r.Unit, Sensitive: r.Sensitive, Evidence: []string{}}})
		}
	}
	return out
}

func segmentKey(s model.Segment) string {
	return fmt.Sprintf("%s|%.2f|%s", s.Channel, s.Start, s.ID)
}

// Apply kiểm tra patch và trả bản sửa mới; không động tới a.
func Apply(a model.Analysis, p Patch, user string, now time.Time) (*model.Review, error) {
	if a.Findings == nil {
		return nil, invalid("the analysis has no result yet")
	}
	r := model.Review{}
	if a.Review != nil && !p.Reset {
		r = *a.Review
	}
	r.UpdatedAt, r.UpdatedBy = now, user
	if p.Summary != nil {
		lines := []string{}
		for _, s := range *p.Summary {
			if s = strings.TrimSpace(s); s != "" {
				lines = append(lines, s)
			}
		}
		if len(lines) > 20 || len(strings.Join(lines, "")) > 4*maxText {
			return nil, invalid("summary is too long")
		}
		r.Summary = lines
	}
	if p.ActionItems != nil {
		items := []model.ActionItem{}
		for _, it := range *p.ActionItems {
			it.Text = strings.TrimSpace(it.Text)
			if it.Text == "" {
				continue
			}
			if len(it.Text) > maxText || it.Owner != "" && it.Owner != model.SpeakerAgent && it.Owner != model.SpeakerCustomer {
				return nil, invalid("action item %q", it.Text)
			}
			if _, err := time.Parse("2006-01-02", it.Due); it.Due != "" && err != nil {
				return nil, invalid("due must be YYYY-MM-DD")
			}
			if it.Evidence == nil {
				it.Evidence = []string{}
			}
			items = append(items, it)
		}
		if len(items) > 30 {
			return nil, invalid("too many action items")
		}
		r.ActionItems = &items
	}
	entities := map[string]model.EntityReview{}
	for k, v := range r.Entities {
		entities[k] = v
	}
	known := map[string]entry{}
	for _, e := range entries(a) {
		known[e.entity.ID] = e
	}
	for _, x := range p.Entities {
		e, ok := known[x.ID]
		if !ok {
			return nil, invalid("unknown entity %q", x.ID)
		}
		rev := model.EntityReview{Type: e.entity.Type, Original: e.entity.Value, Value: e.entity.Value, Unit: e.entity.Unit, Sensitive: e.entity.Sensitive}
		if x.Value != nil {
			v, err := normalizeValue(e.entity.Type, *x.Value)
			if err != nil {
				return nil, err
			}
			rev.Value = v
		} else if old, ok := entities[e.key]; ok {
			rev.Value = old.Value // xác nhận lại không làm mất giá trị đã sửa
		}
		entities[e.key] = rev
	}
	r.Entities = entities
	fields := map[string]string{}
	for k, v := range r.Fields {
		fields[k] = v
	}
	for k, v := range p.Fields {
		if _, ok := a.Findings.Fields[k]; !ok {
			if _, ok = fields[k]; !ok {
				return nil, invalid("unknown field %q", k)
			}
		}
		if len(v) > maxText {
			return nil, invalid("field %q is too long", k)
		}
		fields[k] = strings.TrimSpace(v)
	}
	r.Fields = fields
	segments := map[string]model.SegmentReview{}
	for k, v := range r.Segments {
		segments[k] = v
	}
	byID := map[string]model.Segment{}
	for _, s := range a.Segments {
		byID[s.ID] = s
	}
	for _, x := range p.Segments {
		s, ok := byID[x.ID]
		text := strings.TrimSpace(x.Text)
		if !ok || len(text) > maxText {
			return nil, invalid("segment %q", x.ID)
		}
		if text == "" || text == s.Text { // về lại bản gốc
			delete(segments, segmentKey(s))
			continue
		}
		segments[segmentKey(s)] = model.SegmentReview{Original: s.Text, Text: text}
	}
	r.Segments = segments
	return &r, nil
}

var reNonDigit = regexp.MustCompile(`\D`)

func normalizeValue(kind, v string) (string, error) {
	v = strings.TrimSpace(v)
	if v == "" || len(v) > 200 || strings.Contains(v, "*") {
		return "", invalid("value of a %s entity", kind)
	}
	switch kind {
	case model.EntityMoney:
		if v = strings.TrimLeft(reNonDigit.ReplaceAllString(v, ""), "0"); v == "" || len(v) > 15 {
			return "", invalid("money must be a positive amount")
		}
	case model.EntityPhone:
		if v = sensitive.NormalizePhone(v); len(v) < 3 || len(v) > 15 {
			return "", invalid("phone number")
		}
	case model.EntityDatetime:
		for _, layout := range []string{"2006-01-02", "2006-01-02T15:04", "2006-01-02T15:04:05Z07:00"} {
			if _, err := time.Parse(layout, v); err == nil {
				return v, nil
			}
		}
		return "", invalid("datetime must be YYYY-MM-DD or YYYY-MM-DDTHH:MM")
	}
	return v, nil
}

// Present dựng kết quả trả ra ngoài. Mặc định số cá nhân bị che; reveal chỉ dùng cho vai trò được phép.
func Present(a model.Analysis, values []sensitive.Value, reveal bool) model.Result {
	reveal = reveal || !a.Redacted // doanh nghiệp đã tắt che dữ liệu
	show := func(s string) string {
		if reveal {
			return sensitive.Reveal(s, values)
		}
		return hide(s)
	}
	// Một giá trị nhạy cảm đứng riêng: hiện vài ký tự cuối để đối chiếu.
	value := func(s string) string {
		s = sensitive.Reveal(s, values)
		if reveal {
			return s
		}
		return sensitive.Obscure(s)
	}
	out := model.Result{
		SchemaVersion: model.SchemaVersion, AnalysisID: a.ID, ExternalRef: a.ExternalRef, CallID: a.CallID, Source: a.Source,
		Direction: a.Meta.Direction, AgentID: a.AgentID, Status: a.Status, Step: a.Step, ErrorCode: a.ErrorCode, Error: a.Error,
		Profile: model.ProfileRef{ID: a.ProfileID, Version: a.ProfileVersion}, DurationSec: a.DurationSec, HasAudio: len(a.Audio.Files()) > 0,
		Segments: []model.Segment{}, OccurredAt: a.OccurredAt, CreatedAt: a.CreatedAt, CompletedAt: a.CompletedAt,
		Findings: model.Findings{Summary: []model.Statement{}, Topics: []string{}, ActionItems: []model.ActionItem{}, Entities: []model.Entity{},
			Fields: map[string]model.Field{}, Scorecard: []model.Criterion{}, Alerts: []model.Alert{}},
	}
	rev := a.Review
	if rev == nil {
		rev = &model.Review{}
	} else {
		out.Review = &model.ReviewInfo{UpdatedAt: rev.UpdatedAt, UpdatedBy: rev.UpdatedBy}
	}
	edits := matchSegments(a.Segments, rev.Segments)
	for i, s := range a.Segments {
		if e, ok := edits[i]; ok {
			s.OriginalText, s.Text = show(s.Text), e.Text
		}
		s.Text = show(s.Text)
		out.Segments = append(out.Segments, s)
	}
	if a.Findings == nil {
		return out
	}
	f := a.Findings
	out.CustomerIntent, out.Sentiment, out.Score = show(f.CustomerIntent), f.Sentiment, f.Score
	out.Topics = append(out.Topics, f.Topics...)
	evidence := map[string][]string{}
	for _, s := range f.Summary {
		s.Text = show(s.Text)
		evidence[s.Text] = s.Evidence
		out.Summary = append(out.Summary, s)
	}
	if rev.Summary != nil {
		out.Review.OriginalSummary = out.Summary
		out.Summary = []model.Statement{}
		for _, t := range rev.Summary {
			t = show(t)
			out.Summary = append(out.Summary, model.Statement{Text: t, Evidence: orEmpty(evidence[t])})
		}
	}
	for _, it := range f.ActionItems {
		it.Text = show(it.Text)
		out.ActionItems = append(out.ActionItems, it)
	}
	if rev.ActionItems != nil {
		out.Review.OriginalActionItems = out.ActionItems
		out.ActionItems = []model.ActionItem{}
		for _, it := range *rev.ActionItems {
			it.Text, it.Evidence = show(it.Text), orEmpty(it.Evidence)
			out.ActionItems = append(out.ActionItems, it)
		}
	}
	for _, x := range entries(a) {
		e := x.entity
		view := show
		switch {
		case e.Sensitive:
			view = value
		case e.Type == model.EntityMoney, e.Type == model.EntityDatetime: // chuỗi chữ số nhưng không phải số cá nhân
			view = func(s string) string { return s }
		}
		original := e.Value
		if r, ok := rev.Entities[x.key]; ok {
			e.Status, e.ReasonCode, e.Reason = model.ConfirmedByUser, "", ""
			if r.Value != original {
				e.Value, e.OriginalValue = r.Value, view(original)
			}
		}
		e.Value, e.Reason = view(e.Value), show(e.Reason)
		out.Entities = append(out.Entities, e)
	}
	for k, x := range f.Fields {
		if v, ok := rev.Fields[k]; ok {
			x.Edited, x.Value = v != x.Value, v
		}
		x.Value = show(x.Value)
		out.Fields[k] = x
	}
	for k, v := range rev.Fields {
		if _, ok := out.Fields[k]; !ok {
			out.Fields[k] = model.Field{Label: k, Value: show(v), Evidence: []string{}, Edited: true}
		}
	}
	for _, c := range f.Scorecard {
		c.Reason = show(c.Reason)
		out.Scorecard = append(out.Scorecard, c)
	}
	for _, x := range f.Alerts {
		x.Reason = show(x.Reason)
		out.Alerts = append(out.Alerts, x)
	}
	return out
}

func orEmpty(s []string) []string {
	if s == nil {
		return []string{}
	}
	return s
}

// hide che số cá nhân người dùng tự gõ vào phần sửa; phần của AI đã là nhãn [PHONE_1].
func hide(s string) string {
	var b strings.Builder
	last := 0
	for _, m := range sensitive.Find(s) {
		b.WriteString(s[last:m.Start] + sensitive.Obscure(m.Value))
		last = m.End
	}
	return b.String() + s[last:]
}

// matchSegments gắn câu đã sửa vào bản chữ hiện tại. Chép lời lại có thể đổi mã câu và lệch mốc, nên tìm trong
// khoảng 1 giây cùng kênh: ưu tiên câu còn nguyên lời gốc, sau đó tới câu gần nhất.
func matchSegments(segs []model.Segment, edits map[string]model.SegmentReview) map[int]model.SegmentReview {
	keys := make([]string, 0, len(edits))
	for k := range edits {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	out := map[int]model.SegmentReview{}
	for _, k := range keys {
		part := strings.SplitN(k, "|", 3)
		if len(part) != 3 {
			continue
		}
		at, err := strconv.ParseFloat(part[1], 64)
		if err != nil {
			continue
		}
		best, lowest := -1, 4.0
		for i, s := range segs {
			gap := math.Abs(s.Start - at)
			if _, taken := out[i]; taken || s.Channel != part[0] || gap > 1 {
				continue
			}
			if s.Text != edits[k].Original {
				gap += 2
			} else if s.ID == part[2] {
				gap = -1
			}
			if gap < lowest {
				best, lowest = i, gap
			}
		}
		if best >= 0 {
			out[best] = edits[k]
		}
	}
	return out
}
