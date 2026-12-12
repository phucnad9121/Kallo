package ai

import (
	"context"
	"errors"
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func TestWorkerEnqueueFilterRetryAndStates(t *testing.T) {
	store := NewMemoryInsightStore()
	attempts := 0
	worker := NewWorker(store, func(_ context.Context, task AnalyzeTask) (Insight, error) {
		attempts++
		if attempts == 1 {
			return Insight{}, errors.New("temporary network error")
		}
		return Insight{Summary: "Khách hỏi giá gói cơ bản", Sentiment: "positive", AgentScore: 9}, nil
	})
	worker.MaxRetries = 2

	// Cuộc gọi quá ngắn (< 5s) -> bỏ qua
	okShort, _ := worker.EnqueueFromCallEnded("t1", contracts.CallEnded{
		LinkedId:      "short-1",
		Duration:      3,
		RecordingPath: "/rec/short-1.wav",
	})
	if okShort || worker.PendingCount() != 0 {
		t.Fatalf("expected short call to be skipped")
	}

	// Cuộc gọi hợp lệ (>= 5s) -> vào hàng đợi trạng thái pending
	okLong, err := worker.EnqueueFromCallEnded("t1", contracts.CallEnded{
		LinkedId:      "long-1",
		Duration:      12,
		RecordingPath: "/rec/long-1.wav",
	})
	if err != nil || !okLong || worker.PendingCount() != 1 {
		t.Fatalf("enqueue failed: ok=%v err=%v", okLong, err)
	}
	ins, _ := store.Get("call-long-1")
	if ins.Status != "pending" {
		t.Fatalf("status = %s, want pending", ins.Status)
	}

	// Worker xử lý: lần 1 lỗi, tự retry lần 2 -> done
	if !worker.ProcessNext(context.Background()) {
		t.Fatal("expected ProcessNext to process 1 job")
	}
	doneIns, _ := store.Get("call-long-1")
	if doneIns.Status != "done" || doneIns.Attempts != 2 || doneIns.AgentScore != 9 {
		t.Fatalf("unexpected done insight: %+v", doneIns)
	}
}
