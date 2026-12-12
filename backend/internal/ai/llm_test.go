package ai

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestLLMClientRetriesOnceOnInvalidJSON(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := calls.Add(1)
		w.Header().Set("Content-Type", "application/json")
		if n == 1 {
			// Lần 1 trả về JSON hỏng để kiểm tra cơ chế retry 1 lần
			_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"khong phai json"}}]}`))
			return
		}
		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"{\"summary\":\"Khách hỏi báo giá\",\"customer_intent\":\"hỏi giá\",\"sentiment\":\"positive\",\"topics\":[\"báo giá\"],\"action_items\":[\"gửi bảng giá\"],\"agent_score\":8.5,\"agent_feedback\":\"Tư vấn rõ ràng\"}"}}]}`))
	}))
	defer srv.Close()

	client := NewLLMClient(srv.URL, "test-key", "llama-3.3-70b-versatile")
	res, err := client.AnalyzeTranscript(context.Background(), "Khách: Cho hỏi giá. Agent: Dạ gói cơ bản...")
	if err != nil {
		t.Fatalf("AnalyzeTranscript failed: %v", err)
	}
	if calls.Load() != 2 {
		t.Fatalf("expected 2 attempts (1 retry), got %d", calls.Load())
	}
	if res.Sentiment != "positive" || res.AgentScore != 8.5 {
		t.Fatalf("unexpected analysis result: %+v", res)
	}
}
