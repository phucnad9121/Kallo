// Package monitor kiểm tra định kỳ các dependency (AMI, Asterisk, Postgres, Redis...)
// và gửi cảnh báo ngay khi một dependency chuyển trạng thái up <-> down.
package monitor

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"sort"
	"sync"
	"time"
)

// Check trả nil khi dependency hoạt động bình thường.
type Check func(ctx context.Context) error

// Alert là một lần đổi trạng thái.
type Alert struct {
	Name  string
	Up    bool
	Error string
	At    time.Time
}

func (a Alert) Text(service string) string {
	if a.Up {
		return fmt.Sprintf("[%s] ĐÃ KHÔI PHỤC: %s hoạt động lại (%s)", service, a.Name, a.At.Format(time.RFC3339))
	}
	return fmt.Sprintf("[%s] SỰ CỐ: %s mất kết nối: %s (%s)", service, a.Name, a.Error, a.At.Format(time.RFC3339))
}

// Sink nhận cảnh báo (webhook, Telegram...).
type Sink interface {
	Send(ctx context.Context, text string) error
}

// Watcher giữ trạng thái từng check. FailThreshold lần lỗi liên tiếp mới báo down
// để tránh báo nhầm khi chập chờn; một lần thành công là báo phục hồi.
type Watcher struct {
	Service       string
	Interval      time.Duration
	Timeout       time.Duration
	FailThreshold int

	checks map[string]Check
	sinks  []Sink
	logger *slog.Logger
	now    func() time.Time

	mu    sync.Mutex
	up    map[string]bool
	fails map[string]int
}

func NewWatcher(logger *slog.Logger, checks map[string]Check, sinks ...Sink) *Watcher {
	if logger == nil {
		logger = slog.Default()
	}
	up := make(map[string]bool, len(checks))
	for n := range checks {
		up[n] = true // giả định ban đầu là up: nếu khởi động đã hỏng thì vẫn báo sự cố
	}
	return &Watcher{
		Service: "kallo-backend", Interval: 15 * time.Second, Timeout: 3 * time.Second, FailThreshold: 2,
		checks: checks, sinks: sinks, logger: logger, now: time.Now,
		up: up, fails: map[string]int{},
	}
}

// Run chạy vòng kiểm tra cho tới khi ctx bị hủy.
func (w *Watcher) Run(ctx context.Context) {
	t := time.NewTicker(w.Interval)
	defer t.Stop()
	for {
		w.Tick(ctx)
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// Tick chạy mọi check một lần và trả các cảnh báo đã phát.
func (w *Watcher) Tick(ctx context.Context) []Alert {
	names := make([]string, 0, len(w.checks))
	for n := range w.checks {
		names = append(names, n)
	}
	sort.Strings(names)
	var alerts []Alert
	for _, n := range names {
		cctx, cancel := context.WithTimeout(ctx, w.Timeout)
		err := w.checks[n](cctx)
		cancel()
		if a, ok := w.observe(n, err); ok {
			alerts = append(alerts, a)
		}
	}
	for _, a := range alerts {
		w.dispatch(ctx, a)
	}
	return alerts
}

func (w *Watcher) observe(name string, err error) (Alert, bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if err == nil {
		w.fails[name] = 0
		if !w.up[name] {
			w.up[name] = true
			return Alert{Name: name, Up: true, At: w.now()}, true
		}
		return Alert{}, false
	}
	w.fails[name]++
	if w.up[name] && w.fails[name] >= w.FailThreshold {
		w.up[name] = false
		return Alert{Name: name, Up: false, Error: err.Error(), At: w.now()}, true
	}
	return Alert{}, false
}

func (w *Watcher) dispatch(ctx context.Context, a Alert) {
	if a.Up {
		w.logger.Info("dependency recovered", "component", a.Name, "alert", true)
	} else {
		w.logger.Error("dependency down", "component", a.Name, "error", a.Error, "alert", true)
	}
	text := a.Text(w.Service)
	for _, s := range w.sinks {
		sctx, cancel := context.WithTimeout(ctx, 5*time.Second)
		if err := s.Send(sctx, text); err != nil {
			w.logger.Warn("send alert failed", "component", a.Name, "error", err.Error())
		}
		cancel()
	}
}

// WebhookSink POST {"text": "..."} (Slack, Discord, Google Chat, Mattermost đều nhận).
type WebhookSink struct {
	URL    string
	Client *http.Client
}

func (s WebhookSink) Send(ctx context.Context, text string) error {
	body, _ := json.Marshal(map[string]string{"text": text, "content": text})
	return post(ctx, s.Client, s.URL, "application/json", bytes.NewReader(body))
}

// TelegramSink gửi qua Bot API sendMessage.
type TelegramSink struct {
	Token, ChatID string
	BaseURL       string // để trống = https://api.telegram.org (đổi trong test)
	Client        *http.Client
}

func (s TelegramSink) Send(ctx context.Context, text string) error {
	base := s.BaseURL
	if base == "" {
		base = "https://api.telegram.org"
	}
	form := url.Values{"chat_id": {s.ChatID}, "text": {text}}
	return post(ctx, s.Client, base+"/bot"+s.Token+"/sendMessage", "application/x-www-form-urlencoded", bytes.NewBufferString(form.Encode()))
}

func post(ctx context.Context, c *http.Client, u, ctype string, body io.Reader) error {
	if c == nil {
		c = &http.Client{Timeout: 5 * time.Second}
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u, body)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", ctype)
	resp, err := c.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, resp.Body)
	if resp.StatusCode >= 300 {
		return fmt.Errorf("alert endpoint status %d", resp.StatusCode)
	}
	return nil
}
