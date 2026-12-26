package review

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
)

var phone = []sensitive.Value{{Token: "PHONE_1", Kind: sensitive.Phone, Value: "0903456281"}}

func sample() model.Analysis {
	return model.Analysis{ID: "a", Status: model.StatusDone, Redacted: true,
		Segments: []model.Segment{
			{ID: "s1", Start: 1, Channel: "caller", Speaker: "customer", Text: "số chị là [PHONE_1]"},
			{ID: "s2", Start: 4, Channel: "callee", Speaker: "agent", Text: "gói trị mục 6.500.000 đồng"},
		},
		Findings: &model.Findings{
			Summary: []model.Statement{{Text: "Khách để lại số [PHONE_1]", Evidence: []string{"s1"}}},
			Entities: []model.Entity{
				{ID: "e1", Type: "phone", Value: "[PHONE_1]", Status: model.NeedsReview, Sensitive: true, Reason: "chưa đối chiếu", Evidence: []string{"s1"}},
				{ID: "e2", Type: "money", Value: "6500000", Unit: "VND", Status: model.NeedsReview, Evidence: []string{"s2"}},
			},
			Fields: map[string]model.Field{"service": {Label: "Dịch vụ", Value: "trị mục"}},
		}}
}

func str(s string) *string { return &s }

func apply(t *testing.T, a model.Analysis, p Patch) model.Analysis {
	t.Helper()
	r, err := Apply(a, p, "user-1", time.Now())
	if err != nil {
		t.Fatal(err)
	}
	a.Review = r
	return a
}

func TestPersonalNumbersAreHiddenUnlessRevealed(t *testing.T) {
	a := apply(t, sample(), Patch{Summary: &[]string{"Gọi lại 0903 456 281"}, Entities: []EntityPatch{{ID: "e1", Value: str("0903 456 288")}},
		Segments: []SegmentPatch{{ID: "s1", Text: "số chị là 0903456288"}}})
	raw, _ := json.Marshal(Present(a, phone, false))
	for _, leak := range []string{"0903456281", "0903456288", "0903 456 281"} {
		if strings.Contains(string(raw), leak) {
			t.Fatalf("lộ số %s: %s", leak, raw)
		}
	}
	r := Present(a, phone, false)
	if r.Entities[0].Value != "*******288" || r.Entities[0].OriginalValue != "*******281" {
		t.Fatalf("got %+v", r.Entities[0])
	}
	r = Present(a, phone, true)
	if r.Entities[0].Value != "0903456288" || r.Segments[0].OriginalText != "số chị là 0903456281" || r.Review.OriginalSummary[0].Text != "Khách để lại số 0903456281" {
		t.Fatalf("got %+v", r)
	}
}

func TestEditsKeepOriginalAndSurviveRerun(t *testing.T) {
	a := apply(t, sample(), Patch{
		Entities: []EntityPatch{{ID: "e2", Value: str("6.800.000 đ")}}, Fields: map[string]string{"service": "trị mụn"},
		Segments: []SegmentPatch{{ID: "s2", Text: "gói trị mụn 6.800.000 đồng"}},
	})
	// Chạy lại: mã câu đổi, mốc lệch, AI không còn nhắc tới số tiền.
	b := sample()
	b.Review = a.Review
	b.Segments = []model.Segment{{ID: "s1", Start: 4.6, Channel: "callee", Text: "gói trị mục 6.500.000 đồng"}}
	b.Findings.Entities = b.Findings.Entities[:1]
	r := Present(b, phone, false)
	if r.Segments[0].Text != "gói trị mụn 6.800.000 đồng" || r.Segments[0].OriginalText != "gói trị mục 6.500.000 đồng" {
		t.Fatalf("got %+v", r.Segments)
	}
	last := r.Entities[len(r.Entities)-1]
	if last.ID != "r1" || last.Value != "6800000" || last.OriginalValue != "6500000" || last.Status != model.ConfirmedByUser {
		t.Fatalf("got %+v", last)
	}
	if f := r.Fields["service"]; f.Value != "trị mụn" || !f.Edited {
		t.Fatalf("got %+v", f)
	}
	if b.Findings.Fields["service"].Value != "trị mục" {
		t.Fatal("bản gốc bị ghi đè")
	}
}

func TestConfirmKeepsValue(t *testing.T) {
	a := apply(t, sample(), Patch{Entities: []EntityPatch{{ID: "e2"}}})
	if e := Present(a, phone, false).Entities[1]; e.Status != model.ConfirmedByUser || e.Value != "6500000" || e.OriginalValue != "" {
		t.Fatalf("got %+v", e)
	}
	if a = apply(t, a, Patch{Reset: true}); Present(a, phone, false).Entities[1].Status != model.NeedsReview {
		t.Fatal("bỏ sửa phải trả về trạng thái ban đầu")
	}
}

func TestInvalidPatches(t *testing.T) {
	for name, p := range map[string]Patch{
		"giá trị lạ":    {Entities: []EntityPatch{{ID: "e9"}}},
		"gửi số đã che": {Entities: []EntityPatch{{ID: "e1", Value: str("*******281")}}},
		"tiền không số": {Entities: []EntityPatch{{ID: "e2", Value: str("miễn phí")}}},
		"trường lạ":     {Fields: map[string]string{"x": "1"}},
		"câu lạ":        {Segments: []SegmentPatch{{ID: "s9", Text: "a"}}},
		"ngày sai":      {ActionItems: &[]model.ActionItem{{Text: "gọi lại", Due: "mai"}}},
	} {
		if _, err := Apply(sample(), p, "u", time.Now()); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

// Bản chữ gửi qua API có thể không có mốc giây: sửa một câu không được dính sang câu giống hệt.
func TestEditOneOfTwoIdenticalSentences(t *testing.T) {
	a := model.Analysis{Redacted: true, Findings: &model.Findings{}, Segments: []model.Segment{
		{ID: "s1", Channel: "mixed", Text: "vâng"}, {ID: "s2", Channel: "mixed", Text: "vâng"}}}
	a = apply(t, a, Patch{Segments: []SegmentPatch{{ID: "s2", Text: "không"}}})
	if r := Present(a, nil, false); r.Segments[0].Text != "vâng" || r.Segments[1].Text != "không" {
		t.Fatalf("got %+v", r.Segments)
	}
}
