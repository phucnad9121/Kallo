package monitor

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

type memSink struct {
	mu   sync.Mutex
	msgs []string
}

func (m *memSink) Send(_ context.Context, t string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.msgs = append(m.msgs, t)
	return nil
}

func TestWatcherTransitions(t *testing.T) {
	var amiErr error
	sink := &memSink{}
	w := NewWatcher(nil, map[string]Check{
		"asterisk_ami": func(context.Context) error { return amiErr },
		"postgres":     func(context.Context) error { return nil },
	}, sink)
	ctx := context.Background()

	if a := w.Tick(ctx); len(a) != 0 {
		t.Fatalf("đang ổn định không được báo: %+v", a)
	}
	amiErr = errors.New("connection refused")
	if a := w.Tick(ctx); len(a) != 0 {
		t.Fatalf("lỗi 1 lần (dưới ngưỡng) không được báo")
	}
	a := w.Tick(ctx)
	if len(a) != 1 || a[0].Up || a[0].Name != "asterisk_ami" {
		t.Fatalf("lỗi 2 lần phải báo down: %+v", a)
	}
	if a := w.Tick(ctx); len(a) != 0 {
		t.Fatalf("vẫn down không được báo lặp")
	}
	amiErr = nil
	if a := w.Tick(ctx); len(a) != 1 || !a[0].Up {
		t.Fatalf("phải báo phục hồi: %+v", a)
	}
	if len(sink.msgs) != 2 || !strings.Contains(sink.msgs[0], "SỰ CỐ") || !strings.Contains(sink.msgs[1], "KHÔI PHỤC") {
		t.Fatalf("nội dung cảnh báo sai: %v", sink.msgs)
	}
}

func TestSinks(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		got = append(got, r.URL.Path+" "+string(b))
	}))
	defer srv.Close()
	ctx := context.Background()
	if err := (WebhookSink{URL: srv.URL + "/hook"}).Send(ctx, "xin chao"); err != nil {
		t.Fatal(err)
	}
	if err := (TelegramSink{Token: "T", ChatID: "42", BaseURL: srv.URL}).Send(ctx, "xin chao"); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(got[0], `"text":"xin chao"`) || !strings.HasPrefix(got[1], "/botT/sendMessage chat_id=42") {
		t.Fatalf("payload sai: %v", got)
	}
	bad := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(500) }))
	defer bad.Close()
	if err := (WebhookSink{URL: bad.URL}).Send(ctx, "x"); err == nil {
		t.Fatal("HTTP 500 phải trả lỗi")
	}
}
