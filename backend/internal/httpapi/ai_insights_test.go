package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

type captureAINotifier struct {
	events []contracts.CallAIDone
}

func (c *captureAINotifier) PublishAIDone(_ string, d contracts.CallAIDone) error {
	c.events = append(c.events, d)
	return nil
}

func TestReanalyzeCallTriggersWorkerAndEmitsAIDone(t *testing.T) {
	st := repository.NewMemoryStore()
	_, _ = st.UpsertCallLog(domain.CallLog{
		ID:            "call-1",
		TenantID:      "t1",
		LinkedID:      "1",
		RecordingPath: "/rec/1.wav",
	})

	insStore := ai.NewMemoryInsightStore()
	notifier := &captureAINotifier{}
	worker := ai.NewWorker(insStore, func(_ context.Context, task ai.AnalyzeTask) (ai.Insight, error) {
		return ai.Insight{Summary: "Phân tích lại thành công", Sentiment: "positive", AgentScore: 9.5}, nil
	})
	worker.SetNotifier(notifier)

	tm := auth.NewTokenManager("test-secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "sup1", TenantID: "t1", Role: "supervisor"}, time.Hour)
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm), WithAI(worker, insStore))

	// Gọi API phân tích lại -> 202 Accepted
	req := httptest.NewRequest(http.MethodPost, "/api/v1/calls/call-1/reanalyze", nil)
	req.Header.Set("Authorization", "Bearer "+tok)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("reanalyze status = %d, want 202: %s", rec.Code, rec.Body.String())
	}

	// Worker xử lý job -> lưu insight và phát call.ai_done
	if !worker.ProcessNext(context.Background()) {
		t.Fatal("expected worker to process reanalyze job")
	}
	if len(notifier.events) != 1 || notifier.events[0].CallId != "call-1" || notifier.events[0].Status != "done" {
		t.Fatalf("expected call.ai_done event, got %+v", notifier.events)
	}

	// Lấy kết quả qua GET /api/v1/calls/call-1/insight
	reqGet := httptest.NewRequest(http.MethodGet, "/api/v1/calls/call-1/insight", nil)
	reqGet.Header.Set("Authorization", "Bearer "+tok)
	recGet := httptest.NewRecorder()
	srv.ServeHTTP(recGet, reqGet)
	if recGet.Code != http.StatusOK {
		t.Fatalf("get insight status = %d, want 200", recGet.Code)
	}
	var got ai.Insight
	_ = json.NewDecoder(recGet.Body).Decode(&got)
	if got.Status != "done" || got.AgentScore != 9.5 {
		t.Fatalf("unexpected insight: %+v", got)
	}
}
