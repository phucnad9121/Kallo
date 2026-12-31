package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/webhook"
)

type integFixture struct {
	srv   *Server
	admin string
	store *repository.MemoryStore
}

func newIntegFixture(t *testing.T, allowHTTP bool) integFixture {
	t.Helper()
	st := repository.NewMemoryStore()
	tm := auth.NewTokenManager("test-secret-for-integration-0123456789")
	is := repository.NewMemoryIntegrationStore()
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm),
		WithIntegration(is, webhook.NewDispatcher(is, nil), []byte("sign-key"), "https://api.kallo.test/", time.Hour, allowHTTP))
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	return integFixture{srv: srv, admin: tok, store: st}
}

func (f integFixture) do(t *testing.T, method, path, token, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	f.srv.ServeHTTP(rec, req)
	return rec
}

func decodeAs[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("decode %s: %v", rec.Body.String(), err)
	}
	return v
}

func (f integFixture) newKey(t *testing.T) string {
	rec := f.do(t, "POST", "/api/v1/integration/api-keys", f.admin, `{"name":"CRM Omnicom"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("tạo API key: %d %s", rec.Code, rec.Body.String())
	}
	return decodeAs[struct{ Key string }](t, rec).Key
}

func TestAPIKeyVerifyAndScope(t *testing.T) {
	f := newIntegFixture(t, false)
	key := f.newKey(t)
	if !strings.HasPrefix(key, apiKeyPrefix) {
		t.Fatalf("khóa sai định dạng: %s", key)
	}

	rec := f.do(t, "GET", "/api/v1/integration/verify", key, "")
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"tenant_id":"default"`) {
		t.Fatalf("verify khóa đúng: %d %s", rec.Code, rec.Body.String())
	}
	if rec := f.do(t, "GET", "/api/v1/integration/verify", apiKeyPrefix+"sai", ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("khóa sai phải 401, nhận %d", rec.Code)
	}
	// Khóa CRM không quản lý được khóa khác và không vào được API của Dashboard.
	if rec := f.do(t, "GET", "/api/v1/integration/api-keys", key, ""); rec.Code != http.StatusForbidden {
		t.Fatalf("khóa CRM liệt kê API key phải 403, nhận %d", rec.Code)
	}
	if rec := f.do(t, "GET", "/api/v1/extensions", key, ""); rec.Code != http.StatusForbidden {
		t.Fatalf("khóa CRM vào API extension phải 403, nhận %d", rec.Code)
	}

	// Danh sách không lộ khóa gốc; thu hồi thì khóa hết hiệu lực.
	list := f.do(t, "GET", "/api/v1/integration/api-keys", f.admin, "")
	if strings.Contains(list.Body.String(), key) {
		t.Fatal("danh sách API key lộ khóa gốc")
	}
	id := decodeAs[struct{ Items []domain.APIKey }](t, list).Items[0].ID
	f.do(t, "DELETE", "/api/v1/integration/api-keys/"+id, f.admin, "")
	if rec := f.do(t, "GET", "/api/v1/integration/verify", key, ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("khóa đã thu hồi phải 401, nhận %d", rec.Code)
	}
}

func TestWebhookRegisterRotateAndValidate(t *testing.T) {
	f := newIntegFixture(t, false)
	key := f.newKey(t)

	if rec := f.do(t, "POST", "/api/v1/integration/webhooks", key, `{"url":"http://crm.local/hook"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("http:// khi chưa bật WEBHOOK_ALLOW_HTTP phải 400, nhận %d", rec.Code)
	}
	if rec := f.do(t, "POST", "/api/v1/integration/webhooks", key, `{"url":"https://crm.test/hook","events":["call.unknown"]}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("sự kiện lạ phải 400, nhận %d", rec.Code)
	}
	rec := f.do(t, "POST", "/api/v1/integration/webhooks", key, `{"url":"https://crm.test/hook"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("tạo webhook: %d %s", rec.Code, rec.Body.String())
	}
	created := decodeAs[struct {
		ID     string
		Secret string
		Events []string
	}](t, rec)
	if !strings.HasPrefix(created.Secret, "whsec_") || len(created.Events) != 2 {
		t.Fatalf("webhook mới phải trả secret và mặc định cả 2 sự kiện: %+v", created)
	}
	if list := f.do(t, "GET", "/api/v1/integration/webhooks", key, ""); strings.Contains(list.Body.String(), created.Secret) {
		t.Fatal("danh sách webhook lộ secret")
	}

	rot := f.do(t, "POST", "/api/v1/integration/webhooks/"+created.ID+"/rotate-secret", key, "")
	newSecret := decodeAs[struct{ Webhook struct{ Secret string } }](t, rot).Webhook.Secret
	if rot.Code != http.StatusOK || newSecret == "" || newSecret == created.Secret {
		t.Fatalf("xoay vòng phải trả secret mới: %d %s", rot.Code, rot.Body.String())
	}
}

func TestCallsSinceLookupAndSignedRecording(t *testing.T) {
	f := newIntegFixture(t, false)
	key := f.newKey(t)
	wav := filepath.Join(t.TempDir(), "rec.wav")
	_ = os.WriteFile(wav, []byte("RIFFfakewav"), 0o644)
	base := time.Date(2026, 12, 20, 1, 0, 0, 0, time.UTC)
	_, _ = f.store.UpsertCallLog(domain.CallLog{ID: "c-old", TenantID: "default", LinkedID: "100.1", EndedAt: base})
	_, _ = f.store.UpsertCallLog(domain.CallLog{ID: "c-new", TenantID: "default", LinkedID: "200.2", EndedAt: base.Add(2 * time.Hour), RecordingPath: wav})

	rec := f.do(t, "GET", "/api/v1/calls?since="+url.QueryEscape(base.Add(time.Hour).Format(time.RFC3339)), key, "")
	page := decodeAs[struct {
		Total int
		Items []CallView
	}](t, rec)
	if page.Total != 1 || page.Items[0].ID != "c-new" {
		t.Fatalf("lọc since sai: %s", rec.Body.String())
	}
	if strings.Contains(rec.Body.String(), wav) {
		t.Fatal("CDR lộ đường dẫn file nội bộ")
	}
	if rec := f.do(t, "GET", "/api/v1/calls?since=hôm-qua", key, ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("since sai định dạng phải 400, nhận %d", rec.Code)
	}

	rec = f.do(t, "GET", "/api/v1/calls/lookup?linked_id=200.2", key, "")
	call := decodeAs[CallView](t, rec)
	if rec.Code != http.StatusOK || !strings.HasPrefix(call.RecordingURL, "https://api.kallo.test/api/v1/recordings/c-new?") {
		t.Fatalf("lookup theo linked_id: %d %s", rec.Code, rec.Body.String())
	}
	if rec := f.do(t, "GET", "/api/v1/calls/lookup?linked_id=khong-co", key, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("linked_id không tồn tại phải 404, nhận %d", rec.Code)
	}

	// URL ký tải được không cần đăng nhập; sửa chữ ký hoặc hết hạn thì bị từ chối.
	path := strings.TrimPrefix(call.RecordingURL, "https://api.kallo.test")
	if rec := f.do(t, "GET", path, "", ""); rec.Code != http.StatusOK || rec.Body.String() != "RIFFfakewav" {
		t.Fatalf("tải ghi âm bằng URL ký: %d", rec.Code)
	}
	// Đổi ký tự cuối sang giá trị khác hẳn: thay cứng "00" sẽ trùng chữ ký thật ~1/256 lần.
	last := byte('0')
	if path[len(path)-1] == '0' {
		last = '1'
	}
	if rec := f.do(t, "GET", path[:len(path)-1]+string(last), "", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("chữ ký bị sửa phải 403, nhận %d", rec.Code)
	}
	expired := f.srv.signedRecordingURL("c-new", time.Now().Add(-time.Minute))
	if rec := f.do(t, "GET", strings.TrimPrefix(expired, "https://api.kallo.test"), "", ""); rec.Code != http.StatusGone {
		t.Fatalf("URL hết hạn phải 410, nhận %d", rec.Code)
	}
}

func TestCORSOriginAllowList(t *testing.T) {
	srv := NewServer(nil, WithCORSOrigin("https://kallo.vn, https://crm.vn"))
	for origin, want := range map[string]string{"https://crm.vn": "https://crm.vn", "https://evil.vn": ""} {
		req := httptest.NewRequest(http.MethodOptions, "/api/v1/auth/login", nil)
		req.Header.Set("Origin", origin)
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != want {
			t.Errorf("origin %s: Allow-Origin = %q, muốn %q", origin, got, want)
		}
	}
}
