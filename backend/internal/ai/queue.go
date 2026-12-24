package ai

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

// AnalyzeTask là payload công việc đưa vào hàng đợi AI sau khi cuộc gọi kết thúc.
type AnalyzeTask struct {
	CallID        string
	TenantID      string
	RecordingPath string
	RedactPII     bool // che PII trong transcript trước khi gửi LLM và lưu
}

// ErrAIDisabled: tenant đã tắt gửi dữ liệu cuộc gọi sang AI bên ngoài.
var ErrAIDisabled = errors.New("ai analysis disabled for tenant")

// Handler xử lý một AnalyzeTask (gọi STT + LLM) và trả về Insight kết quả.
type Handler func(ctx context.Context, task AnalyzeTask) (Insight, error)

// DoneNotifier phát thông báo khi phân tích AI hoàn tất hoặc thất bại (VD: call.ai_done qua WebSocket).
type DoneNotifier interface {
	PublishAIDone(tenantID string, d contracts.CallAIDone) error
}

// Worker quản lý hàng đợi công việc AI (tương thích mô hình asynq: trạng thái, retry, timeout).
type Worker struct {
	MinDurationSec int
	MaxRetries     int
	JobTimeout     time.Duration

	store    InsightStore
	handler  Handler
	notifier DoneNotifier
	policy   PolicySource

	mu    sync.Mutex
	queue []AnalyzeTask
}

func NewWorker(store InsightStore, handler Handler) *Worker {
	return &Worker{
		MinDurationSec: 5,
		MaxRetries:     2,
		JobTimeout:     60 * time.Second,
		store:          store,
		handler:        handler,
	}
}

func (w *Worker) SetNotifier(n DoneNotifier) { w.notifier = n }

// SetPolicy gắn nguồn chính sách quyền riêng tư theo tenant; nil = DefaultPolicy.
func (w *Worker) SetPolicy(p PolicySource) { w.policy = p }

func (w *Worker) policyFor(tenantID string) Policy {
	if w.policy == nil {
		return DefaultPolicy()
	}
	return w.policy.AIPolicy(tenantID)
}

// EnqueueFromCallEnded kiểm tra điều kiện (có file ghi âm và đủ thời lượng tối thiểu) rồi đưa vào hàng đợi.
func (w *Worker) EnqueueFromCallEnded(tenantID string, ev contracts.CallEnded) (bool, error) {
	if ev.RecordingPath == "" || ev.Duration < w.MinDurationSec || !w.policyFor(tenantID).AIEnabled {
		return false, nil
	}
	return true, w.Enqueue(AnalyzeTask{
		CallID:        "call-" + ev.LinkedId,
		TenantID:      tenantID,
		RecordingPath: ev.RecordingPath,
	})
}

// Enqueue đưa trực tiếp một task phân tích vào hàng đợi ở trạng thái pending.
func (w *Worker) Enqueue(task AnalyzeTask) error {
	pol := w.policyFor(task.TenantID)
	if !pol.AIEnabled {
		return ErrAIDisabled
	}
	task.RedactPII = pol.RedactPII
	if err := w.store.Save(Insight{
		CallID:   task.CallID,
		TenantID: task.TenantID,
		Status:   "pending",
	}); err != nil {
		return err
	}
	w.mu.Lock()
	w.queue = append(w.queue, task)
	w.mu.Unlock()
	return nil
}

func (w *Worker) PendingCount() int {
	w.mu.Lock()
	defer w.mu.Unlock()
	return len(w.queue)
}

// ProcessNext lấy 1 task từ hàng đợi, chạy handler kèm timeout & retry, cập nhật trạng thái và phát sự kiện.
func (w *Worker) ProcessNext(ctx context.Context) bool {
	w.mu.Lock()
	if len(w.queue) == 0 {
		w.mu.Unlock()
		return false
	}
	task := w.queue[0]
	w.queue = w.queue[1:]
	w.mu.Unlock()

	maxAttempts := w.MaxRetries + 1
	var lastErr error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		_ = w.store.Save(Insight{
			CallID:   task.CallID,
			TenantID: task.TenantID,
			Status:   "processing",
			Attempts: attempt,
		})

		jobCtx, cancel := context.WithTimeout(ctx, w.JobTimeout)
		res, err := w.handler(jobCtx, task)
		cancel()

		if err == nil {
			res.CallID = task.CallID
			res.TenantID = task.TenantID
			res.Status = "done"
			res.Attempts = attempt
			_ = w.store.Save(res)
			if w.notifier != nil {
				_ = w.notifier.PublishAIDone(task.TenantID, contracts.CallAIDone{
					CallId:     task.CallID,
					Status:     "done",
					Sentiment:  res.Sentiment,
					AgentScore: res.AgentScore,
				})
			}
			return true
		}
		lastErr = err
	}

	_ = w.store.Save(Insight{
		CallID:   task.CallID,
		TenantID: task.TenantID,
		Status:   "failed",
		Error:    lastErr.Error(),
		Attempts: maxAttempts,
	})
	if w.notifier != nil {
		_ = w.notifier.PublishAIDone(task.TenantID, contracts.CallAIDone{
			CallId: task.CallID,
			Status: "failed",
		})
	}
	return true
}
