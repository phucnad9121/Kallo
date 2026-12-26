package store

import (
	"database/sql"
	"errors"
	"os"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
)

// each chạy cùng một bài kiểm tra trên bộ nhớ và trên Postgres (khi có TEST_DATABASE_URL trỏ tới một
// database trống đã chạy migration).
func each(t *testing.T, fn func(t *testing.T, s Store, t1, t2 string)) {
	t.Run("memory", func(t *testing.T) { fn(t, NewMemory(), "t1", "t2") })
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		return
	}
	t.Run("postgres", func(t *testing.T) {
		db, err := sql.Open("pgx", url)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { db.Close() })
		if _, err := db.Exec(`DELETE FROM ai_jobs`); err != nil {
			t.Fatal(err)
		}
		t1, t2 := NewID(), NewID() // tenant riêng cho mỗi bài
		for _, id := range []string{t1, t2} {
			if _, err := db.Exec(`INSERT INTO tenants (id, name) VALUES ($1,$1)`, id); err != nil {
				t.Fatal(err)
			}
		}
		fn(t, Postgres{db}, t1, t2)
	})
}

func newAnalysis(tenant string) model.Analysis {
	return model.Analysis{ID: NewID(), TenantID: tenant, Source: model.SourceUpload, ExternalRef: "ref", OccurredAt: time.Now().UTC().Truncate(time.Second), Meta: model.Meta{Direction: "inbound"}}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func claim(t *testing.T, s Store, worker string, lease time.Duration) Job {
	t.Helper()
	j, err := s.Claim(worker, lease)
	if err != nil || j == nil {
		t.Fatalf("không lấy được việc: %v", err)
	}
	return *j
}

func TestLifecycleKeepsEverything(t *testing.T) {
	each(t, func(t *testing.T, s Store, t1, _ string) {
		a := newAnalysis(t1)
		must(t, s.Create(a, nil))
		j := claim(t, s, "w1", time.Minute)
		if j.AnalysisID != a.ID || j.FromStep != model.StepTranscribe || j.Attempts != 1 {
			t.Fatalf("got %+v", j)
		}
		if extra, _ := s.Claim("w2", time.Minute); extra != nil {
			t.Fatal("việc đang chạy không được giao cho worker thứ hai")
		}
		must(t, s.SavePart(j, "caller:0", []transcribe.Utterance{{Start: 1, End: 2, Text: "alo"}}))
		parts, err := s.Parts(j)
		if err != nil || parts["caller:0"][0].Text != "alo" {
			t.Fatalf("%v %+v", err, parts)
		}
		segs := []model.Segment{{ID: "s1", Start: 1.5, End: 2, Speaker: "customer", Channel: "caller", Text: "số [PHONE_1]"}}
		must(t, s.SaveTranscript(j, segs, []sensitive.Value{{Token: "PHONE_1", Kind: sensitive.Phone, Value: "0903456281"}}, 12.5, true))
		if parts, _ = s.Parts(j); len(parts) != 0 {
			t.Fatal("bản chữ chưa che phải bị xóa sau khi che")
		}
		score := 7.5
		f := model.Findings{Summary: []model.Statement{{Text: "tóm tắt", Evidence: []string{"s1"}}}, Topics: []string{"giá"}, Score: &score, CustomerIntent: "hỏi giá",
			Fields: map[string]model.Field{"x": {Label: "X", Value: "1"}}}
		must(t, s.Complete(j, f, model.ProfileRef{ID: "default", Version: 1}))
		got, err := s.Get(t1, a.ID)
		must(t, err)
		if got.Status != model.StatusDone || got.Segments[0].Start != 1.5 || got.Findings.CustomerIntent != "hỏi giá" || *got.Findings.Score != 7.5 ||
			got.ProfileID != "default" || got.DurationSec != 12.5 || got.CompletedAt == nil || got.Meta.Direction != "inbound" || got.Findings.Fields["x"].Value != "1" {
			t.Fatalf("mất dữ liệu: %+v", got)
		}
		fin, _ := s.Unnotified(10)
		if len(fin) != 1 || fin[0].AnalysisID != a.ID {
			t.Fatalf("got %+v", fin)
		}
		must(t, s.MarkNotified(fin[0].JobID))
		if fin, _ = s.Unnotified(10); len(fin) != 0 {
			t.Fatal("thông báo bị phát lại")
		}
		// Chạy lại không mất phần người dùng sửa.
		must(t, s.SaveReview(t1, a.ID, &model.Review{UpdatedBy: "u", Summary: []string{"đã sửa"}}))
		must(t, s.Requeue(t1, a.ID, model.StepAnalyze, ""))
		if !errors.Is(s.Requeue(t1, a.ID, model.StepAnalyze, ""), ErrBusy) {
			t.Fatal("bấm phân tích lại hai lần phải báo đang chạy")
		}
		j = claim(t, s, "w1", time.Minute)
		must(t, s.Complete(j, model.Findings{}, model.ProfileRef{ID: "default", Version: 1}))
		if got, _ = s.Get(t1, a.ID); got.Review == nil || got.Review.Summary[0] != "đã sửa" {
			t.Fatal("mất bản sửa")
		}
	})
}

func TestTenantsAreIsolated(t *testing.T) {
	each(t, func(t *testing.T, s Store, t1, t2 string) {
		a := newAnalysis(t1)
		must(t, s.Create(a, nil))
		j := claim(t, s, "w", time.Minute)
		must(t, s.SaveTranscript(j, nil, []sensitive.Value{{Token: "PHONE_1", Kind: sensitive.Phone, Value: "0903456281"}}, 1, true))
		must(t, s.Complete(j, model.Findings{}, model.ProfileRef{}))
		if _, err := s.Get(t2, a.ID); !errors.Is(err, ErrNotFound) {
			t.Fatalf("doanh nghiệp khác đọc được phân tích: %v", err)
		}
		if vs, _ := s.PersonalValues(t2, a.ID); len(vs) != 0 {
			t.Fatal("doanh nghiệp khác đọc được số cá nhân")
		}
		if list, _ := s.List(Filter{TenantID: t2}); len(list) != 0 {
			t.Fatal("danh sách lẫn doanh nghiệp")
		}
		if _, err := s.Delete(t2, a.ID); !errors.Is(err, ErrNotFound) {
			t.Fatal("doanh nghiệp khác xóa được phân tích")
		}
		if !errors.Is(s.SaveReview(t2, a.ID, &model.Review{}), ErrNotFound) || !errors.Is(s.Requeue(t2, a.ID, "analyze", ""), ErrNotFound) {
			t.Fatal("doanh nghiệp khác sửa được phân tích")
		}
		must(t, s.AddUsage(t1, a.ID, []usage.Record{{Step: "analyze", CostUSD: 1.5}}))
		u1, _ := s.Usage(t1, time.Now().Add(-time.Hour))
		u2, _ := s.Usage(t2, time.Now().Add(-time.Hour))
		if u1.CostUSD != 1.5 || u2.CostUSD != 0 {
			t.Fatalf("chi phí lẫn doanh nghiệp: %+v %+v", u1, u2)
		}
		_, err := s.SaveProfile(t1, profile.Profile{ID: "clinic", Name: "Phòng khám"})
		must(t, err)
		if _, err := s.Profile(t2, "clinic"); !errors.Is(err, ErrProfileNotFound) {
			t.Fatal("hồ sơ lẫn doanh nghiệp")
		}
		// Xóa là xóa hết, nhưng chi phí đã tính vẫn còn.
		_, err = s.Delete(t1, a.ID)
		must(t, err)
		if u1, _ = s.Usage(t1, time.Now().Add(-time.Hour)); u1.CostUSD != 1.5 {
			t.Fatal("xóa phân tích làm mất chi phí")
		}
	})
}

func TestDeadWorkerJobIsReclaimedAndFenced(t *testing.T) {
	each(t, func(t *testing.T, s Store, t1, _ string) {
		must(t, s.Create(newAnalysis(t1), nil))
		old := claim(t, s, "w1", 50*time.Millisecond)
		must(t, s.SavePart(old, "caller:0", []transcribe.Utterance{{Text: "đã trả tiền"}}))
		time.Sleep(120 * time.Millisecond)
		j := claim(t, s, "w2", time.Minute)
		if j.Attempts != 2 {
			t.Fatalf("got %+v", j)
		}
		if parts, _ := s.Parts(j); parts["caller:0"][0].Text != "đã trả tiền" {
			t.Fatal("phần đã chép phải được dùng lại")
		}
		if !errors.Is(s.Complete(old, model.Findings{}, model.ProfileRef{}), ErrLostLease) || !errors.Is(s.Extend(old, time.Minute), ErrLostLease) {
			t.Fatal("worker cũ không được ghi đè")
		}
		must(t, s.Release(j))
		if j = claim(t, s, "w3", time.Minute); j.Attempts != 2 {
			t.Fatalf("trả việc khi tắt máy không được tính là một lần thử: %+v", j)
		}
		must(t, s.Retry(j, time.Now().Add(time.Hour), "quá tải"))
		if x, _ := s.Claim("w3", time.Minute); x != nil {
			t.Fatal("chưa tới giờ thử lại")
		}
	})
}

func TestProfilesAreVersioned(t *testing.T) {
	each(t, func(t *testing.T, s Store, t1, _ string) {
		p, err := s.Profile(t1, "")
		if err != nil || p.ID != profile.DefaultID || p.Version != 1 {
			t.Fatalf("%v %+v", err, p)
		}
		p, err = s.SaveProfile(t1, profile.Profile{ID: "clinic", Name: "A", IsDefault: true})
		if err != nil || p.Version != 1 {
			t.Fatalf("%v %+v", err, p)
		}
		p, _ = s.SaveProfile(t1, profile.Profile{ID: "clinic", Name: "B", IsDefault: true, Vocabulary: []string{"soi da"}})
		if p.Version != 2 {
			t.Fatalf("got %+v", p)
		}
		if p, _ = s.Profile(t1, ""); p.Name != "B" || p.Vocabulary[0] != "soi da" {
			t.Fatalf("hồ sơ mặc định sai: %+v", p)
		}
		if !errors.Is(s.DeleteProfile(t1, "clinic"), ErrProfileDefault) {
			t.Fatal("không được xóa hồ sơ mặc định")
		}
		d := profile.Default()
		if d, err = s.SaveProfile(t1, d); err != nil || d.Version != 2 {
			t.Fatalf("%v %+v", err, d)
		}
		must(t, s.DeleteProfile(t1, "clinic"))
		if ps, _ := s.Profiles(t1); len(ps) != 1 || !ps[0].IsDefault {
			t.Fatalf("got %+v", ps)
		}
	})
}

func TestListFiltersAndRetention(t *testing.T) {
	each(t, func(t *testing.T, s Store, t1, _ string) {
		for i, topic := range []string{"giá", "bảo hành"} {
			a := newAnalysis(t1)
			a.OccurredAt = a.OccurredAt.AddDate(0, 0, -20*i)
			a.AgentID = []string{"101", "102"}[i]
			must(t, s.Create(a, nil))
			j := claim(t, s, "w", time.Minute)
			must(t, s.Complete(j, model.Findings{Topics: []string{topic}, Alerts: []model.Alert{{Type: "customer_upset"}},
				Scorecard: []model.Criterion{{Key: "greeting", Result: "fail"}},
				Entities:  []model.Entity{{Type: "money", Value: "1000", Status: "needs_review"}}}, model.ProfileRef{}))
		}
		count := func(f Filter) int {
			f.TenantID = t1
			l, err := s.List(f)
			must(t, err)
			return len(l)
		}
		for name, c := range map[string]struct {
			f    Filter
			want int
		}{
			"tất cả":             {Filter{}, 2},
			"chủ đề":             {Filter{Topic: "giá"}, 1},
			"nhân viên":          {Filter{AgentID: "102"}, 1},
			"7 ngày":             {Filter{Since: time.Now().AddDate(0, 0, -7)}, 1},
			"cảnh báo":           {Filter{Alert: "customer_upset"}, 2},
			"tiêu chí trượt":     {Filter{Criterion: "greeting", Result: "fail"}, 2},
			"tiêu chí đạt":       {Filter{Criterion: "greeting", Result: "pass"}, 0},
			"chờ xác nhận":       {Filter{NeedsReview: true}, 2},
			"nhân viên + chủ đề": {Filter{AgentID: "102", Topic: "giá"}, 0},
		} {
			if n := count(c.f); n != c.want {
				t.Errorf("%s: %d, muốn %d", name, n, c.want)
			}
		}
		set := DefaultSettings()
		set.RetentionDays = 7
		must(t, s.SaveSettings(t1, set))
		old, err := s.Expired(time.Now())
		if err != nil || len(old) != 1 || old[0].AgentID != "102" {
			t.Fatalf("%v %d", err, len(old))
		}
	})
}
