package report

import (
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
)

// Mỗi con số trong báo cáo phải bằng số dòng khi mở danh sách với bộ lọc tương ứng.
func TestEveryNumberMatchesTheList(t *testing.T) {
	st := store.NewMemory()
	base := time.Date(2026, 12, 20, 20, 0, 0, 0, time.UTC)
	for i := 0; i < 40; i++ {
		a := model.Analysis{ID: store.NewID(), TenantID: "t1", AgentID: []string{"101", "102", "103"}[i%3], OccurredAt: base.Add(time.Duration(i) * 5 * time.Hour)}
		if err := st.Create(a, nil); err != nil {
			t.Fatal(err)
		}
		j, _ := st.Claim("w", time.Minute)
		if i%10 == 9 {
			_ = st.Fail(*j, "provider_error", "x")
			continue
		}
		f := model.Findings{Sentiment: []string{"positive", "neutral", "negative"}[i%3], Topics: []string{"giá", []string{"bảo hành", "giá"}[i%2]},
			Scorecard: []model.Criterion{{Key: "greeting", Label: "Chào hỏi", Result: []string{"pass", "fail", "insufficient_data"}[i%3]}}}
		if i%4 == 0 {
			f.Alerts = []model.Alert{{Type: "customer_upset", Label: "Khách bực bội"}, {Type: "customer_upset", Label: "Khách bực bội"}}
			f.Entities = []model.Entity{{Type: "money", Value: "1", Status: model.NeedsReview}}
		}
		if i%2 == 0 {
			s := float64(i % 10)
			f.Score = &s
		}
		_ = st.Complete(*j, f, model.ProfileRef{})
	}
	list := func(f store.Filter) int {
		f.TenantID = "t1"
		l, err := st.List(f)
		if err != nil {
			t.Fatal(err)
		}
		return len(l)
	}
	all, _ := st.List(store.Filter{TenantID: "t1"})
	zone := time.FixedZone("", 7*3600)
	r := Build(all, zone)
	check := func(name string, got int, f store.Filter) {
		t.Helper()
		if want := list(f); got != want || want == 0 {
			t.Errorf("%s: báo cáo %d, danh sách %d", name, got, want)
		}
	}
	check("tổng", r.Total, store.Filter{})
	check("xong", r.Done, store.Filter{Status: "done"})
	check("hỏng", r.Failed, store.Filter{Status: "failed"})
	check("chờ xác nhận", r.NeedsReview, store.Filter{NeedsReview: true})
	check("có cảnh báo", r.WithAlerts, store.Filter{Alert: store.AnyAlert})
	for k, n := range r.Sentiment {
		check("cảm xúc "+k, n, store.Filter{Sentiment: k})
	}
	for _, c := range r.Topics {
		check("chủ đề "+c.Key, c.Count, store.Filter{Topic: c.Key})
	}
	for _, c := range r.Alerts {
		check("cảnh báo "+c.Key, c.Count, store.Filter{Alert: c.Key})
	}
	for _, c := range r.Criteria {
		check("đạt", c.Pass, store.Filter{Criterion: c.Key, Result: "pass"})
		check("không đạt", c.Fail, store.Filter{Criterion: c.Key, Result: "fail"})
	}
	for _, a := range r.Agents {
		check("nhân viên "+a.AgentID, a.Total, store.Filter{AgentID: a.AgentID, Status: "done"})
	}
	for _, d := range r.Days {
		from, _ := time.ParseInLocation("2006-01-02", d.Date, zone)
		check("ngày "+d.Date, d.Total, store.Filter{Status: "done", Since: from, Until: from.AddDate(0, 0, 1)})
	}
}

func TestEmptyReport(t *testing.T) {
	if r := Build(nil, time.UTC); r.Score != nil || r.Topics == nil || r.Total != 0 {
		t.Fatalf("got %+v", r)
	}
}
