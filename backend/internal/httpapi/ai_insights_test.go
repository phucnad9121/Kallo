package httpapi

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
	"github.com/phucnad9121/kallo/backend/internal/ai/service"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

type aiRig struct {
	srv     *Server
	ai      *service.Service
	st      *store.Memory
	privacy *repository.MemoryPrivacyStore
	tm      *auth.TokenManager
}

func newAIRig(t *testing.T) *aiRig {
	calls := repository.NewMemoryStore()
	for _, id := range []string{"t1", "t2"} {
		_, _ = calls.UpsertCallLog(domain.CallLog{ID: "call-" + id, TenantID: id, LinkedID: id, Direction: "inbound", Caller: "0903456281", AgentID: "101", Duration: 60, RecordingPath: "/rec/" + id + ".wav", EndedAt: time.Now().UTC()})
	}
	r := &aiRig{st: store.NewMemory(), privacy: repository.NewMemoryPrivacyStore(), tm: auth.NewTokenManager("test-secret")}
	r.ai = &service.Service{Store: r.st, Privacy: r.privacy, RecordingsDir: t.TempDir(), UploadsDir: t.TempDir(), Logger: slog.New(slog.NewTextHandler(io.Discard, nil))}
	r.srv = NewServer(nil, WithStore(calls), WithTokenManager(r.tm), WithPrivacyStore(r.privacy), WithAI(r.ai))
	return r
}

func (r *aiRig) call(role, tenant, method, path, body string) *httptest.ResponseRecorder {
	tok, _ := r.tm.Sign(auth.Claims{Sub: "u1", TenantID: tenant, Role: role}, time.Hour)
	req := httptest.NewRequest(method, "/api/v1"+path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tok)
	rec := httptest.NewRecorder()
	r.srv.ServeHTTP(rec, req)
	return rec
}

// finish đóng vai ai-worker: nhận việc và ghi một kết quả mẫu.
func (r *aiRig) finish(t *testing.T) {
	t.Helper()
	j, err := r.st.Claim("w", time.Minute)
	if err != nil || j == nil {
		t.Fatalf("không có việc: %v", err)
	}
	score := 8.0
	segs := []model.Segment{{ID: "s1", Start: 1, End: 2, Channel: "caller", Speaker: "customer", Text: "số chị là [PHONE_1]"}}
	_ = r.st.SaveTranscript(*j, segs, []sensitive.Value{{Token: "PHONE_1", Kind: sensitive.Phone, Value: "0912000111"}}, 60, true)
	if err := r.st.Complete(*j, model.Findings{Sentiment: "neutral", Score: &score, Topics: []string{"giá"},
		Summary:  []model.Statement{{Text: "Khách hỏi giá", Evidence: []string{"s1"}}},
		Entities: []model.Entity{{ID: "e1", Type: "phone", Value: "[PHONE_1]", Status: model.NeedsReview, Sensitive: true, Evidence: []string{"s1"}}},
	}, model.ProfileRef{ID: "default", Version: 1}); err != nil {
		t.Fatal(err)
	}
}

func TestReanalyzeThenReadInsight(t *testing.T) {
	r := newAIRig(t)
	if rec := r.call("supervisor", "t1", "POST", "/calls/call-t1/reanalyze", ""); rec.Code != http.StatusAccepted {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec := r.call("supervisor", "t1", "POST", "/calls/call-t1/reanalyze", ""); rec.Code != http.StatusConflict {
		t.Fatalf("bấm hai lần: %d", rec.Code)
	}
	r.finish(t)
	rec := r.call("agent", "t1", "GET", "/calls/call-t1/insight", "")
	var got model.Result
	_ = json.Unmarshal(rec.Body.Bytes(), &got)
	if got.Status != "done" || got.SchemaVersion != 1 || *got.Score != 8 || got.CallID != "call-t1" || strings.Contains(rec.Body.String(), "0912000111") {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec = r.call("agent", "t1", "GET", "/calls/call-t1/insight?reveal=true", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("nhân viên không được xem số đầy đủ: %d", rec.Code)
	}
	if rec = r.call("supervisor", "t1", "GET", "/calls/call-t1/insight?reveal=true", ""); !strings.Contains(rec.Body.String(), "0912000111") {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec = r.call("admin", "t2", "GET", "/calls/call-t1/insight", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("doanh nghiệp khác đọc được: %d", rec.Code)
	}
	var announced []model.Result
	publish := func(_ string, x model.Result) { announced = append(announced, x) }
	r.ai.Announce(publish)
	r.ai.Announce(publish)
	if len(announced) != 1 || announced[0].CallID != "call-t1" {
		t.Fatalf("phải báo đúng một lần: %+v", announced)
	}
}

func TestReanalyzeRespectsPrivacy(t *testing.T) {
	r := newAIRig(t)
	_ = r.privacy.SavePrivacy("t1", domain.PrivacySettings{AIEnabled: false})
	if rec := r.call("admin", "t1", "POST", "/calls/call-t1/reanalyze", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("got %d", rec.Code)
	}
	ok, err := r.ai.CallEnded(domain.CallLog{ID: "call-t1", TenantID: "t1", Duration: 60, RecordingPath: "/rec/a.wav"})
	if ok || err != nil {
		t.Fatalf("đã đưa cuộc gọi vào hàng đợi dù tắt AI: %v %v", ok, err)
	}
	_ = r.privacy.SavePrivacy("t1", domain.PrivacySettings{AIEnabled: true})
	if ok, _ = r.ai.CallEnded(domain.CallLog{ID: "call-x", TenantID: "t1", Duration: 3, RecordingPath: "/rec/a.wav"}); ok {
		t.Fatal("cuộc gọi quá ngắn phải bỏ qua")
	}
}
