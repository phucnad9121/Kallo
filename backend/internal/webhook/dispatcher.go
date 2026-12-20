// Package webhook gửi sự kiện của Kallo (call.ended, call.ai_done) sang URL hệ thống ngoài
// đăng ký, có ký HMAC-SHA256 và thử lại theo backoff khi bên nhận lỗi.
package webhook

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// Tên sự kiện hỗ trợ.
const (
	EventCallEnded  = "call.ended"
	EventCallAIDone = "call.ai_done"
	EventPing       = "ping" // chỉ dùng cho nút "Gửi thử"
)

// SupportedEvents là các sự kiện được phép đăng ký.
var SupportedEvents = []string{EventCallEnded, EventCallAIDone}

// Header bên nhận dùng để xác thực:
//
//	X-Kallo-Signature: t=<unix>,v1=<hex>[,v1=<hex bí mật cũ>]
//	v1 = HMAC-SHA256(secret, "<t>.<body>")
const (
	HeaderSignature = "X-Kallo-Signature"
	HeaderEvent     = "X-Kallo-Event"
	HeaderDelivery  = "X-Kallo-Delivery"
)

// Envelope là thân JSON gửi đi.
type Envelope struct {
	ID        string    `json:"id"` // duy nhất mỗi sự kiện, bên nhận dùng để chống xử lý trùng
	Type      string    `json:"type"`
	TenantID  string    `json:"tenant_id"`
	CreatedAt time.Time `json:"created_at"`
	Data      any       `json:"data"`
}

// Sign tính chữ ký v1 cho một thân và mốc thời gian.
func Sign(secret string, ts int64, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(strconv.FormatInt(ts, 10) + "."))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

// SignatureHeader dựng giá trị header, ký kèm bí mật cũ nếu còn trong hạn xoay vòng.
func SignatureHeader(ep domain.WebhookEndpoint, ts int64, body []byte, now time.Time) string {
	h := fmt.Sprintf("t=%d,v1=%s", ts, Sign(ep.Secret, ts, body))
	if ep.PrevSecret != "" && now.Before(ep.PrevExpiresAt) {
		h += ",v1=" + Sign(ep.PrevSecret, ts, body)
	}
	return h
}

// EndpointSource là phần của IntegrationStore mà Dispatcher cần.
type EndpointSource interface {
	ListWebhooks(tenantID string) []domain.WebhookEndpoint
	GetWebhook(tenantID, id string) (domain.WebhookEndpoint, error)
}

// Delivery là một lần gửi (kèm các lần thử lại) tới một endpoint.
type Delivery struct {
	ID         string    `json:"id"`
	EndpointID string    `json:"endpoint_id"`
	TenantID   string    `json:"-"`
	Event      string    `json:"event"`
	Attempts   int       `json:"attempts"`
	Status     string    `json:"status"` // pending | delivered | failed
	LastCode   int       `json:"last_code,omitempty"`
	LastError  string    `json:"last_error,omitempty"`
	NextAt     time.Time `json:"next_at,omitempty"`
	UpdatedAt  time.Time `json:"updated_at"`
	Body       []byte    `json:"-"`
}

// DeliveryStore lưu lần gửi xuống kho bền vững (Postgres); nil thì chỉ giữ trong bộ nhớ.
type DeliveryStore interface {
	SaveDelivery(d Delivery) error
	// LoadDeliveries trả lần gửi đang pending và lịch sử gần đây (cũ trước).
	LoadDeliveries(recent int) (pending, history []Delivery, err error)
}

// Dispatcher giữ hàng đợi gửi trong bộ nhớ và ghi từng thay đổi xuống DeliveryStore (nếu có)
// để khởi động lại backend không mất lần thử lại đang chờ.
type Dispatcher struct {
	src     EndpointSource
	client  *http.Client
	logger  *slog.Logger
	Backoff []time.Duration // khoảng chờ trước mỗi lần thử lại; hết danh sách thì đánh dấu failed
	Now     func() time.Time
	store   DeliveryStore

	mu      sync.Mutex
	pending []*Delivery
	recent  []Delivery // lịch sử gần nhất để xem trên API
}

func NewDispatcher(src EndpointSource, logger *slog.Logger) *Dispatcher {
	if logger == nil {
		logger = slog.Default()
	}
	return &Dispatcher{
		src:     src,
		client:  &http.Client{Timeout: 10 * time.Second},
		logger:  logger,
		Backoff: []time.Duration{10 * time.Second, time.Minute, 5 * time.Minute, 30 * time.Minute, 2 * time.Hour},
		Now:     func() time.Time { return time.Now().UTC() },
	}
}

// UseStore gắn kho bền vững và nạp lại hàng đợi đang chờ cùng lịch sử gần đây.
func (d *Dispatcher) UseStore(st DeliveryStore) (int, error) {
	pending, history, err := st.LoadDeliveries(200)
	if err != nil {
		return 0, err
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	d.store = st
	for i := range pending {
		dl := pending[i]
		d.pending = append(d.pending, &dl)
	}
	for _, h := range history {
		h.Body = nil
		d.recent = append(d.recent, h)
	}
	return len(pending), nil
}

func (d *Dispatcher) persist(dl *Delivery) {
	if d.store == nil {
		return
	}
	if err := d.store.SaveDelivery(*dl); err != nil {
		d.logger.Error("webhook delivery save failed", "delivery", dl.ID, "error", err)
	}
}

// SetClient đổi HTTP client (test).
func (d *Dispatcher) SetClient(c *http.Client) { d.client = c }

// Publish đưa sự kiện vào hàng đợi cho mọi endpoint của tenant đã đăng ký sự kiện này.
func (d *Dispatcher) Publish(tenantID, event string, data any) {
	now := d.Now()
	env := Envelope{ID: "evt_" + randHex(12), Type: event, TenantID: tenantID, CreatedAt: now, Data: data}
	body, err := json.Marshal(env)
	if err != nil {
		d.logger.Error("webhook marshal failed", "event", event, "error", err)
		return
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	for _, ep := range d.src.ListWebhooks(tenantID) {
		if !slices.Contains(ep.Events, event) {
			continue
		}
		dl := &Delivery{
			ID: "dlv_" + randHex(12), EndpointID: ep.ID, TenantID: tenantID, Event: event,
			Status: "pending", NextAt: now, UpdatedAt: now, Body: body,
		}
		d.pending = append(d.pending, dl)
		d.persist(dl)
	}
}

// SendTest gửi ngay một sự kiện ping (đồng bộ) và trả mã HTTP bên nhận.
func (d *Dispatcher) SendTest(ctx context.Context, ep domain.WebhookEndpoint) (int, error) {
	env := Envelope{ID: "evt_" + randHex(12), Type: EventPing, TenantID: ep.TenantID, CreatedAt: d.Now(), Data: map[string]string{"message": "pong"}}
	body, _ := json.Marshal(env)
	return d.send(ctx, ep, EventPing, "dlv_test_"+randHex(6), body)
}

// ProcessDue gửi mọi lần gửi đã tới hạn; gọi định kỳ từ Run.
func (d *Dispatcher) ProcessDue(ctx context.Context) {
	now := d.Now()
	d.mu.Lock()
	var due []*Delivery
	rest := d.pending[:0]
	for _, dl := range d.pending {
		if !dl.NextAt.After(now) {
			due = append(due, dl)
		} else {
			rest = append(rest, dl)
		}
	}
	d.pending = rest
	d.mu.Unlock()

	for _, dl := range due {
		d.attempt(ctx, dl)
	}
}

func (d *Dispatcher) attempt(ctx context.Context, dl *Delivery) {
	dl.Attempts++
	ep, err := d.src.GetWebhook(dl.TenantID, dl.EndpointID)
	if err != nil { // endpoint đã bị xóa: bỏ
		dl.Status, dl.LastError = "failed", "endpoint deleted"
		d.record(dl)
		return
	}
	code, err := d.send(ctx, ep, dl.Event, dl.ID, dl.Body)
	dl.LastCode, dl.UpdatedAt = code, d.Now()
	if err == nil {
		dl.Status, dl.LastError, dl.NextAt = "delivered", "", time.Time{}
		d.record(dl)
		return
	}
	dl.LastError = err.Error()
	if dl.Attempts > len(d.Backoff) {
		dl.Status, dl.NextAt = "failed", time.Time{}
		d.logger.Warn("webhook delivery failed permanently", "delivery", dl.ID, "endpoint", ep.ID, "error", err)
		d.record(dl)
		return
	}
	dl.NextAt = d.Now().Add(d.Backoff[dl.Attempts-1])
	d.record(dl)
	d.mu.Lock()
	d.pending = append(d.pending, dl)
	d.mu.Unlock()
}

func (d *Dispatcher) send(ctx context.Context, ep domain.WebhookEndpoint, event, deliveryID string, body []byte) (int, error) {
	now := d.Now()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, ep.URL, bytes.NewReader(body))
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "Kallo-Webhook/1")
	req.Header.Set(HeaderEvent, event)
	req.Header.Set(HeaderDelivery, deliveryID)
	req.Header.Set(HeaderSignature, SignatureHeader(ep, now.Unix(), body, now))
	resp, err := d.client.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return resp.StatusCode, fmt.Errorf("receiver returned HTTP %d", resp.StatusCode)
	}
	return resp.StatusCode, nil
}

// record lưu bản chụp trạng thái vào lịch sử (giữ 200 bản gần nhất).
func (d *Dispatcher) record(dl *Delivery) {
	d.persist(dl)
	d.mu.Lock()
	defer d.mu.Unlock()
	snap := *dl
	snap.Body = nil
	for i := range d.recent {
		if d.recent[i].ID == dl.ID {
			d.recent[i] = snap
			return
		}
	}
	d.recent = append(d.recent, snap)
	if len(d.recent) > 200 {
		d.recent = d.recent[len(d.recent)-200:]
	}
}

// Deliveries trả lịch sử gửi của một endpoint, mới nhất trước.
func (d *Dispatcher) Deliveries(tenantID, endpointID string) []Delivery {
	d.mu.Lock()
	defer d.mu.Unlock()
	out := []Delivery{}
	for i := len(d.recent) - 1; i >= 0; i-- {
		if r := d.recent[i]; r.TenantID == tenantID && r.EndpointID == endpointID {
			out = append(out, r)
		}
	}
	return out
}

// Run xử lý hàng đợi mỗi giây tới khi ctx kết thúc.
func (d *Dispatcher) Run(ctx context.Context) {
	t := time.NewTicker(time.Second)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			d.ProcessDue(ctx)
		}
	}
}

func randHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
