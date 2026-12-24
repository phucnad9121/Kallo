// Package monitor chạy định kỳ các probe sức khỏe và phát cảnh báo khi một dependency
// chuyển trạng thái (up → down sau đủ số lần lỗi liên tiếp, down → up khi hồi phục).
package monitor

import (
	"context"
	"log/slog"
	"sort"
	"sync"
	"time"
)

// Alert mô tả một lần đổi trạng thái của dependency.
type Alert struct {
	Check string    `json:"check"`
	State string    `json:"state"` // "down" hoặc "up"
	Error string    `json:"error,omitempty"`
	At    time.Time `json:"at"`
}

// Notifier gửi cảnh báo ra kênh ngoài (webhook, Telegram...).
type Notifier interface {
	Notify(ctx context.Context, a Alert) error
}

// Monitor giữ trạng thái từng probe giữa các vòng kiểm tra.
type Monitor struct {
	Checks        map[string]func(context.Context) error
	Interval      time.Duration // chu kỳ kiểm tra
	Timeout       time.Duration // thời gian tối đa mỗi probe
	FailThreshold int           // số lần lỗi liên tiếp mới báo down (chống báo nhầm khi chập chờn)
	Notifiers     []Notifier
	Logger        *slog.Logger

	mu    sync.Mutex
	fails map[string]int
	down  map[string]bool
}

// Run kiểm tra ngay rồi lặp theo Interval cho tới khi ctx bị hủy.
func (m *Monitor) Run(ctx context.Context) {
	if m.Interval <= 0 {
		m.Interval = 10 * time.Second
	}
	t := time.NewTicker(m.Interval)
	defer t.Stop()
	for {
		m.Tick(ctx)
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// Tick chạy mọi probe một lượt và trả về các cảnh báo đã phát.
func (m *Monitor) Tick(ctx context.Context) []Alert {
	if m.Timeout <= 0 {
		m.Timeout = 3 * time.Second
	}
	threshold := m.FailThreshold
	if threshold <= 0 {
		threshold = 2
	}
	names := make([]string, 0, len(m.Checks))
	for name := range m.Checks {
		names = append(names, name)
	}
	sort.Strings(names)

	errs := make([]error, len(names))
	var wg sync.WaitGroup
	for i, name := range names {
		wg.Add(1)
		go func(i int, check func(context.Context) error) {
			defer wg.Done()
			cctx, cancel := context.WithTimeout(ctx, m.Timeout)
			defer cancel()
			errs[i] = check(cctx)
		}(i, m.Checks[name])
	}
	wg.Wait()
	if ctx.Err() != nil {
		return nil
	}

	m.mu.Lock()
	if m.fails == nil {
		m.fails, m.down = map[string]int{}, map[string]bool{}
	}
	var alerts []Alert
	now := time.Now()
	for i, name := range names {
		if err := errs[i]; err != nil {
			m.fails[name]++
			if !m.down[name] && m.fails[name] >= threshold {
				m.down[name] = true
				alerts = append(alerts, Alert{Check: name, State: "down", Error: err.Error(), At: now})
			}
			continue
		}
		m.fails[name] = 0
		if m.down[name] {
			m.down[name] = false
			alerts = append(alerts, Alert{Check: name, State: "up", At: now})
		}
	}
	m.mu.Unlock()

	for _, a := range alerts {
		m.emit(ctx, a)
	}
	return alerts
}

// Down trả về danh sách dependency đang ở trạng thái down.
func (m *Monitor) Down() []string {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []string
	for name, d := range m.down {
		if d {
			out = append(out, name)
		}
	}
	sort.Strings(out)
	return out
}

func (m *Monitor) emit(ctx context.Context, a Alert) {
	if m.Logger != nil {
		level := slog.LevelWarn
		if a.State == "down" {
			level = slog.LevelError
		}
		m.Logger.Log(ctx, level, "health alert", "check", a.Check, "state", a.State, "error", a.Error)
	}
	for _, n := range m.Notifiers {
		nctx, cancel := context.WithTimeout(ctx, 5*time.Second)
		if err := n.Notify(nctx, a); err != nil && m.Logger != nil {
			m.Logger.Warn("alert notify failed", "check", a.Check, "error", err)
		}
		cancel()
	}
}
