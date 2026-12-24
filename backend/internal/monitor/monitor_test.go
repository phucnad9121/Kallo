package monitor

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

type recorder struct {
	mu     sync.Mutex
	alerts []Alert
}

func (r *recorder) Notify(_ context.Context, a Alert) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.alerts = append(r.alerts, a)
	return nil
}

func TestTickTransitionsWithThreshold(t *testing.T) {
	var amiErr error
	rec := &recorder{}
	m := &Monitor{
		Checks: map[string]func(context.Context) error{
			"asterisk_ami": func(context.Context) error { return amiErr },
			"postgres":     func(context.Context) error { return nil },
		},
		FailThreshold: 2,
		Notifiers:     []Notifier{rec},
	}
	ctx := context.Background()

	if got := m.Tick(ctx); len(got) != 0 {
		t.Fatalf("healthy tick alerted: %v", got)
	}
	amiErr = errors.New("connection refused")
	if got := m.Tick(ctx); len(got) != 0 {
		t.Fatalf("first failure must not alert (threshold 2): %v", got)
	}
	got := m.Tick(ctx)
	if len(got) != 1 || got[0].Check != "asterisk_ami" || got[0].State != "down" || got[0].Error != "connection refused" {
		t.Fatalf("expected down alert, got %v", got)
	}
	if got := m.Tick(ctx); len(got) != 0 {
		t.Fatalf("still down must not re-alert: %v", got)
	}
	if d := m.Down(); len(d) != 1 || d[0] != "asterisk_ami" {
		t.Fatalf("Down()=%v", d)
	}
	amiErr = nil
	got = m.Tick(ctx)
	if len(got) != 1 || got[0].State != "up" {
		t.Fatalf("expected recovery alert, got %v", got)
	}
	if len(rec.alerts) != 2 || len(m.Down()) != 0 {
		t.Fatalf("notifier got %d alerts, down=%v", len(rec.alerts), m.Down())
	}
}

func TestFlappingBelowThresholdIsSilent(t *testing.T) {
	n := 0
	m := &Monitor{Checks: map[string]func(context.Context) error{
		"redis": func(context.Context) error {
			n++
			if n%2 == 0 {
				return errors.New("timeout")
			}
			return nil
		},
	}, FailThreshold: 2}
	for i := 0; i < 6; i++ {
		if got := m.Tick(context.Background()); len(got) != 0 {
			t.Fatalf("flapping alerted at tick %d: %v", i, got)
		}
	}
}

func TestWebhookAndTelegramNotifiers(t *testing.T) {
	var bodies []string
	var paths []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		bodies = append(bodies, string(b))
		paths = append(paths, r.URL.Path)
	}))
	defer srv.Close()
	a := Alert{Check: "asterisk_ami", State: "down", Error: "eof"}

	if err := (WebhookNotifier{URL: srv.URL, Env: "staging"}).Notify(context.Background(), a); err != nil {
		t.Fatal(err)
	}
	var payload map[string]any
	if err := json.Unmarshal([]byte(bodies[0]), &payload); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(payload["text"].(string), "MẤT KẾT NỐI: asterisk_ami") || payload["state"] != "down" {
		t.Fatalf("webhook payload=%v", payload)
	}

	tg := TelegramNotifier{Token: "T0K", ChatID: "42", Env: "staging", APIURL: srv.URL}
	if err := tg.Notify(context.Background(), a); err != nil {
		t.Fatal(err)
	}
	if paths[1] != "/botT0K/sendMessage" || !strings.Contains(bodies[1], "chat_id=42") {
		t.Fatalf("telegram path=%s body=%s", paths[1], bodies[1])
	}
}

func TestNotifierHTTPErrorHidesURL(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer srv.Close()
	err := (TelegramNotifier{Token: "SECRET", ChatID: "1", APIURL: srv.URL}).Notify(context.Background(), Alert{State: "up"})
	if err == nil || strings.Contains(err.Error(), "SECRET") {
		t.Fatalf("err=%v", err)
	}
}
