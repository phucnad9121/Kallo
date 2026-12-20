package webhook

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func setup(t *testing.T, url string, events ...string) (*Dispatcher, *repository.MemoryIntegrationStore, *time.Time) {
	t.Helper()
	st := repository.NewMemoryIntegrationStore()
	_ = st.SaveWebhook(domain.WebhookEndpoint{ID: "wh1", TenantID: "default", URL: url, Events: events, Secret: "s3cr3t"})
	d := NewDispatcher(st, nil)
	now := time.Date(2026, 12, 20, 8, 0, 0, 0, time.UTC)
	d.Now = func() time.Time { return now }
	return d, st, &now
}

func TestSignatureVerifiesWithSecret(t *testing.T) {
	var got atomic.Value
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		sig := r.Header.Get(HeaderSignature)
		var ts int64
		var v1 string
		for _, part := range strings.Split(sig, ",") {
			k, v, _ := strings.Cut(part, "=")
			switch k {
			case "t":
				ts, _ = json.Number(v).Int64()
			case "v1":
				if v1 == "" {
					v1 = v
				}
			}
		}
		if v1 != Sign("s3cr3t", ts, body) {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		got.Store(string(body))
		w.WriteHeader(http.StatusNoContent)
	}))
	defer srv.Close()

	d, _, _ := setup(t, srv.URL, EventCallEnded)
	d.Publish("default", EventCallEnded, map[string]string{"linked_id": "171.5"})
	d.Publish("default", EventCallAIDone, map[string]string{"x": "không đăng ký"}) // bị bỏ qua
	d.ProcessDue(context.Background())

	body, _ := got.Load().(string)
	if !strings.Contains(body, `"type":"call.ended"`) || !strings.Contains(body, "171.5") {
		t.Fatalf("bên nhận không nhận đúng sự kiện: %q", body)
	}
	if ds := d.Deliveries("default", "wh1"); len(ds) != 1 || ds[0].Status != "delivered" {
		t.Fatalf("mong đợi 1 lần gửi delivered, nhận %+v", ds)
	}
}

func TestRetryWithBackoffThenFail(t *testing.T) {
	var hits atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		hits.Add(1)
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer srv.Close()

	d, _, now := setup(t, srv.URL, EventCallEnded)
	d.Backoff = []time.Duration{time.Minute, time.Hour}
	d.Publish("default", EventCallEnded, nil)

	d.ProcessDue(context.Background()) // lần 1 lỗi -> chờ 1 phút
	d.ProcessDue(context.Background()) // chưa tới hạn
	if hits.Load() != 1 {
		t.Fatalf("chưa tới hạn mà đã gửi lại: %d", hits.Load())
	}
	*now = now.Add(time.Minute)
	d.ProcessDue(context.Background()) // lần 2 lỗi -> chờ 1 giờ
	*now = now.Add(time.Hour)
	d.ProcessDue(context.Background()) // lần 3 lỗi -> hết backoff
	*now = now.Add(24 * time.Hour)
	d.ProcessDue(context.Background())

	if hits.Load() != 3 {
		t.Fatalf("mong đợi 3 lần gửi, nhận %d", hits.Load())
	}
	ds := d.Deliveries("default", "wh1")
	if len(ds) != 1 || ds[0].Status != "failed" || ds[0].LastCode != 502 {
		t.Fatalf("mong đợi failed sau 3 lần, nhận %+v", ds)
	}
}

func TestRotatedSecretSignsBothUntilExpiry(t *testing.T) {
	now := time.Date(2026, 12, 20, 8, 0, 0, 0, time.UTC)
	ep := domain.WebhookEndpoint{Secret: "new", PrevSecret: "old", PrevExpiresAt: now.Add(time.Hour)}
	h := SignatureHeader(ep, 1, []byte("{}"), now)
	if !strings.Contains(h, Sign("new", 1, []byte("{}"))) || !strings.Contains(h, Sign("old", 1, []byte("{}"))) {
		t.Fatalf("trong hạn xoay vòng phải ký cả hai bí mật: %s", h)
	}
	if h := SignatureHeader(ep, 1, []byte("{}"), now.Add(2*time.Hour)); strings.Contains(h, Sign("old", 1, []byte("{}"))) {
		t.Fatalf("hết hạn thì không ký bí mật cũ: %s", h)
	}
}
