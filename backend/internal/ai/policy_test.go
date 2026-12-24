package ai

import (
	"context"
	"errors"
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

type staticPolicy map[string]Policy

func (p staticPolicy) AIPolicy(t string) Policy { return p[t] }

func TestWorkerRespectsTenantPolicy(t *testing.T) {
	var got AnalyzeTask
	w := NewWorker(NewMemoryInsightStore(), func(_ context.Context, task AnalyzeTask) (Insight, error) {
		got = task
		return Insight{}, nil
	})
	w.SetPolicy(staticPolicy{"off": {AIEnabled: false}, "on": {AIEnabled: true, RedactPII: true}})

	ok, _ := w.EnqueueFromCallEnded("off", contracts.CallEnded{LinkedId: "a", Duration: 60, RecordingPath: "/r/a.wav"})
	if ok || w.PendingCount() != 0 {
		t.Fatalf("tenant tắt AI không được đưa vào hàng đợi")
	}
	if err := w.Enqueue(AnalyzeTask{CallID: "x", TenantID: "off"}); !errors.Is(err, ErrAIDisabled) {
		t.Fatalf("expected ErrAIDisabled, got %v", err)
	}
	if ok, _ := w.EnqueueFromCallEnded("on", contracts.CallEnded{LinkedId: "b", Duration: 60, RecordingPath: "/r/b.wav"}); !ok {
		t.Fatalf("tenant bật AI phải được đưa vào hàng đợi")
	}
	w.ProcessNext(context.Background())
	if !got.RedactPII {
		t.Fatalf("task phải mang cờ RedactPII theo chính sách tenant")
	}
}
