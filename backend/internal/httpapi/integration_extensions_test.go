package httpapi

import (
	"context"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/webhook"
)

// fakeAstDB mô phỏng AstDB (dùng cho cả thời gian đổ chuông và voice-token).
type fakeAstDB struct {
	mu sync.Mutex
	kv map[string]string
}

func (f *fakeAstDB) DBPut(_ context.Context, family, key, val string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.kv[family+"/"+key] = val
	return nil
}

func (f *fakeAstDB) DBDel(_ context.Context, family, key string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.kv, family+"/"+key)
	return nil
}

func (f *fakeAstDB) get(k string) (string, bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	v, ok := f.kv[k]
	return v, ok
}

func newCRMExtFixture(t *testing.T) (integFixture, string, *fakeAstDB, *fakeQueuePauser) {
	t.Helper()
	st := repository.NewMemoryStore()
	tm := auth.NewTokenManager("test-secret-for-integration-0123456789")
	is := repository.NewMemoryIntegrationStore()
	db := &fakeAstDB{kv: map[string]string{}}
	qp := &fakeQueuePauser{}
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm), WithAstDB(db), WithQueuePauser(qp),
		WithVoiceTokens("wss://kallo.test/ws", time.Hour, db),
		WithIntegration(is, webhook.NewDispatcher(is, nil), []byte("k"), "https://kallo.test", time.Hour, false))
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	f := integFixture{srv: srv, admin: tok, store: st}
	return f, f.newKey(t), db, qp
}

func TestCRMExtensionLifecycle(t *testing.T) {
	f, key, db, qp := newCRMExtFixture(t)

	// Tạo cho user CRM: tự cấp số từ 120, ghi thời gian đổ chuông vào AstDB.
	rec := f.do(t, "POST", "/api/v1/integration/extensions", key, `{"external_user_id":"crm-u1","display_name":"Lan","ring_timeout":20}`)
	ext := decodeAs[domain.Extension](t, rec)
	if rec.Code != http.StatusCreated || ext.Number != "120" || ext.RingTimeout != 20 {
		t.Fatalf("tạo máy nhánh: %d %s", rec.Code, rec.Body.String())
	}
	if v, _ := db.get("kallo/ring/default/120"); v != "20" {
		t.Fatalf("AstDB kallo/ring/120 = %q, muốn 20", v)
	}
	// Gọi lại cùng user CRM: trả máy nhánh cũ, không tạo trùng.
	rec = f.do(t, "POST", "/api/v1/integration/extensions", key, `{"external_user_id":"crm-u1"}`)
	if rec.Code != http.StatusOK || decodeAs[domain.Extension](t, rec).Number != "120" {
		t.Fatalf("gọi lại phải trả máy nhánh cũ: %d %s", rec.Code, rec.Body.String())
	}
	if rec := f.do(t, "POST", "/api/v1/integration/extensions", key, `{"external_user_id":"crm-u2"}`); decodeAs[domain.Extension](t, rec).Number != "121" {
		t.Fatalf("user thứ hai phải nhận 121: %s", rec.Body.String())
	}

	// Kiểm tra đầu vào.
	for body, why := range map[string]string{
		`{"display_name":"x"}`:                         "thiếu external_user_id",
		`{"external_user_id":"u9","number":"2001"}`:    "số ngoài 1XX",
		`{"external_user_id":"u9","ring_timeout":300}`: "ring_timeout quá lớn",
		`{"external_user_id":"u9","number":"120"}`:     "trùng số",
	} {
		if rec := f.do(t, "POST", "/api/v1/integration/extensions", key, body); rec.Code < 400 {
			t.Errorf("%s phải lỗi, nhận %d", why, rec.Code)
		}
	}

	// Lọc theo user CRM.
	list := decodeAs[struct{ Items []domain.Extension }](t, f.do(t, "GET", "/api/v1/integration/extensions?external_user_id=crm-u2", key, ""))
	if len(list.Items) != 1 || list.Items[0].Number != "121" {
		t.Fatalf("lọc theo external_user_id sai: %+v", list.Items)
	}

	// Đổi thời gian đổ chuông có hiệu lực ngay trong AstDB.
	if rec := f.do(t, "PATCH", "/api/v1/integration/extensions/120", key, `{"ring_timeout":45}`); rec.Code != http.StatusOK {
		t.Fatalf("PATCH: %d %s", rec.Code, rec.Body.String())
	}
	if v, _ := db.get("kallo/ring/default/120"); v != "45" {
		t.Fatalf("AstDB sau PATCH = %q, muốn 45", v)
	}
	if rec := f.do(t, "PATCH", "/api/v1/integration/extensions/120", key, `{"external_user_id":"crm-u2"}`); rec.Code != http.StatusConflict {
		t.Fatalf("gán user đã có máy nhánh khác phải 409, nhận %d", rec.Code)
	}

	// Voice-token cho đúng máy nhánh; máy nhánh lạ thì 404.
	rec = f.do(t, "POST", "/api/v1/integration/extensions/120/voice-token", key, "")
	tok := decodeAs[VoiceToken](t, rec)
	if rec.Code != http.StatusOK || tok.Extension != "120" || tok.Password == "" || rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("voice-token: %d %s", rec.Code, rec.Body.String())
	}
	if v, _ := db.get("kallo/auth/tok-default-120"); !strings.Contains(v, tok.Password) {
		t.Fatal("voice-token chưa được ghi vào AstDB")
	}
	if rec := f.do(t, "POST", "/api/v1/integration/extensions/199/voice-token", key, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("máy nhánh không tồn tại phải 404, nhận %d", rec.Code)
	}

	// Tạm dừng nhận cuộc gọi đồng bộ sang queue.
	if rec := f.do(t, "POST", "/api/v1/integration/extensions/120/status", key, `{"status":"break"}`); rec.Code != http.StatusOK {
		t.Fatalf("status break: %d %s", rec.Code, rec.Body.String())
	}
	if len(qp.calls) != 1 || qp.calls[0].ext != "120@default.kallo.local" || !qp.calls[0].paused {
		t.Fatalf("QueuePause không được gọi đúng: %+v", qp.calls)
	}

	// Xóa: thu hồi token và khóa đổ chuông.
	if rec := f.do(t, "DELETE", "/api/v1/integration/extensions/120", key, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE: %d", rec.Code)
	}
	if _, ok := db.get("kallo/auth/tok-default-120"); ok {
		t.Fatal("xóa máy nhánh phải thu hồi voice-token")
	}
	if _, ok := db.get("kallo/ring/default/120"); ok {
		t.Fatal("xóa máy nhánh phải xóa khóa đổ chuông")
	}
}

type notMemberPauser struct{}

func (notMemberPauser) QueuePause(context.Context, string, bool, string) error {
	return errNotMember
}

var errNotMember = &pauseErr{"queue pause failed: Interface not found"}

type pauseErr struct{ s string }

func (e *pauseErr) Error() string { return e.s }

func TestCRMStatusWhenNotInAnyQueue(t *testing.T) {
	f, key, _, _ := newCRMExtFixture(t)
	WithQueuePauser(notMemberPauser{})(f.srv)
	f.do(t, "POST", "/api/v1/integration/extensions", key, `{"external_user_id":"u1"}`)
	rec := f.do(t, "POST", "/api/v1/integration/extensions/120/status", key, `{"status":"break"}`)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"in_queue":false`) {
		t.Fatalf("máy nhánh ngoài queue vẫn phải đổi được trạng thái: %d %s", rec.Code, rec.Body.String())
	}
}
