// Package jobs lấy việc từ hàng đợi, chạy pipeline, thử lại có khoảng chờ và dọn dữ liệu quá hạn.
package jobs

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/pipeline"
	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
)

// Delays là khoảng chờ trước mỗi lần thử lại; hết danh sách thì báo failed.
var Delays = []time.Duration{10 * time.Second, time.Minute, 5 * time.Minute, 30 * time.Minute}

type Runner struct {
	Store       store.Store
	Run         func(ctx context.Context, j store.Job) error // thường là Pipeline.Run
	Name        string
	Concurrency int
	Lease       time.Duration // worker chết thì sau khoảng này việc được giao lại
	Timeout     time.Duration // giới hạn một lần chạy
	Poll        time.Duration
	Logger      *slog.Logger
	Alive       func() // gọi mỗi vòng để báo còn sống
	Now         func() time.Time
}

// Loop chạy tới khi ctx bị hủy, rồi trả lại các việc đang dở.
func (r *Runner) Loop(ctx context.Context) {
	var wg sync.WaitGroup
	for i := 0; i < max(1, r.Concurrency); i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for ctx.Err() == nil {
				if r.Alive != nil {
					r.Alive()
				}
				if !r.Next(ctx) {
					select {
					case <-ctx.Done():
					case <-time.After(r.Poll):
					}
				}
			}
		}()
	}
	wg.Add(1)
	go func() {
		defer wg.Done()
		for {
			r.Purge()
			select {
			case <-ctx.Done():
				return
			case <-time.After(time.Hour):
			}
		}
	}()
	wg.Wait()
}

// Next xử lý một việc; trả false khi hàng đợi trống.
func (r *Runner) Next(ctx context.Context) bool {
	j, err := r.Store.Claim(r.Name, r.Lease)
	if err != nil {
		r.Logger.Error("claim ai job failed", "error", err)
		return false
	}
	if j == nil {
		return false
	}
	log := r.Logger.With("analysis_id", j.AnalysisID, "tenant_id", j.TenantID, "attempt", j.Attempts)
	// Worker chết giữa chừng nhiều lần (ví dụ file làm tràn bộ nhớ) cũng phải dừng.
	if j.Attempts > len(Delays)+1 {
		r.report(log, r.Store.Fail(*j, "worker_crashed", "the worker stopped repeatedly while processing this analysis"))
		return true
	}
	started := r.Now()
	runCtx, cancel := context.WithTimeout(ctx, r.Timeout)
	stop := r.heartbeat(runCtx, cancel, *j)
	err = r.Run(runCtx, *j)
	cancel()
	stop()

	switch {
	case err == nil:
		log.Info("ai analysis done", "seconds", r.Now().Sub(started).Seconds())
	case errors.Is(err, store.ErrLostLease), errors.Is(err, store.ErrNotFound):
		log.Warn("ai job dropped", "reason", err.Error())
	case ctx.Err() != nil:
		r.report(log, r.Store.Release(*j)) // đang tắt: trả việc để lần chạy sau làm tiếp ngay
	case provider.IsPermanent(err), j.Attempts > len(Delays):
		log.Error("ai analysis failed", "error", err)
		r.report(log, r.Store.Fail(*j, pipeline.Code(err), pipeline.Reason(err)))
	default:
		wait := max(Delays[j.Attempts-1], provider.RetryAfter(err))
		log.Warn("ai analysis will be retried", "error", err, "wait", wait.String())
		r.report(log, r.Store.Retry(*j, r.Now().Add(wait), pipeline.Reason(err)))
	}
	return true
}

func (r *Runner) report(log *slog.Logger, err error) {
	if err != nil {
		log.Error("update ai job failed", "error", err)
	}
}

// heartbeat gia hạn quyền giữ việc; mất quyền thì hủy lần chạy để không tốn tiền vô ích.
func (r *Runner) heartbeat(ctx context.Context, cancel context.CancelFunc, j store.Job) (stop func()) {
	done := make(chan struct{})
	go func() {
		defer close(done)
		for {
			select {
			case <-ctx.Done():
				return
			case <-time.After(r.Lease / 3):
				if r.Alive != nil {
					r.Alive()
				}
				if errors.Is(r.Store.Extend(j, r.Lease), store.ErrLostLease) {
					cancel()
					return
				}
			}
		}
	}()
	return func() { <-done }
}

// Purge xóa phân tích quá thời hạn lưu của từng doanh nghiệp.
func (r *Runner) Purge() {
	old, err := r.Store.Expired(r.Now())
	if err != nil {
		r.Logger.Error("list expired ai analyses failed", "error", err)
		return
	}
	for _, a := range old {
		if _, err := r.Store.Delete(a.TenantID, a.ID); err != nil {
			r.Logger.Error("delete expired ai analysis failed", "analysis_id", a.ID, "error", err)
			continue
		}
		RemoveAudio(a, r.Logger)
	}
	if len(old) > 0 {
		r.Logger.Info("expired ai analyses deleted", "count", len(old))
	}
}

// RemoveAudio xóa file do API nhận. Ghi âm của tổng đài có chính sách lưu riêng (RECORDING_RETENTION_DAYS).
func RemoveAudio(a model.Analysis, log *slog.Logger) {
	if !a.Audio.Managed {
		return
	}
	for _, f := range a.Audio.Files() {
		if err := os.Remove(f); err != nil && !errors.Is(err, os.ErrNotExist) {
			log.Error("delete ai audio file failed", "error", err)
		}
	}
}
