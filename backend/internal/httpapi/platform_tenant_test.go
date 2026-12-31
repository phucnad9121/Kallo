package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/provisioning"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func callAs(t *testing.T, srv *Server, method, path, tok, tenant, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set(actAsTenantHeader, tenant)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	return rec
}

func TestPlatformActsAsTenantAndAssignsHotline(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	db := &fakeAstDB{kv: map[string]string{}}
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()), WithTokenManager(tm), WithAstDB(db),
		WithTenants(repository.NewMemoryTenantStore(), &provisioning.QueueProvisioner{OutPath: t.TempDir() + "/queues.conf"}))
	platform, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	agent, _ := tm.Sign(auth.Claims{Sub: "u9", TenantID: "default", Role: "agent"}, time.Hour)
	acmeAdmin, _ := tm.Sign(auth.Claims{Sub: "u2", TenantID: "acme", Role: "admin"}, time.Hour)

	if rec := call(t, srv, "POST", "/api/v1/tenants", platform, `{"id":"acme","name":"ACME","admin_email":"a@acme.vn","admin_password":"AcmePass12345"}`); rec.Code != http.StatusCreated {
		t.Fatalf("tạo tenant: %d %s", rec.Code, rec.Body.String())
	}
	// Trunk của nhà vận hành, khách dùng chung.
	if rec := call(t, srv, "POST", "/api/v1/pbx/trunks", platform, `{"name":"vt","provider":"viettel","host":"1.2.3.4","port":5060,"auth_mode":"ip","codecs":"alaw"}`); rec.Code != http.StatusCreated {
		t.Fatalf("trunk: %d", rec.Code)
	}

	// API key của tenant mặc định thao tác thay tenant acme.
	rec := call(t, srv, "POST", "/api/v1/integration/api-keys", platform, `{"name":"CRM"}`)
	key := decodeAs[struct{ Key string }](t, rec).Key
	if rec := callAs(t, srv, "POST", "/api/v1/pbx/dids", key, "acme", `{"number":"02471001000","kind":"hotline","trunk":"vt"}`); rec.Code == http.StatusCreated {
		t.Fatal("API key vai trò integration không được gán số (chỉ admin)")
	}
	if rec := callAs(t, srv, "POST", "/api/v1/pbx/dids", platform, "acme", `{"number":"02471001000","kind":"hotline","trunk":"vt"}`); rec.Code != http.StatusCreated {
		t.Fatalf("nhà vận hành gán số cho acme: %d %s", rec.Code, rec.Body.String())
	}
	if v, _ := db.get("did/02471001000"); v != "acme" {
		t.Fatalf("did thuộc tenant = %q", v)
	}
	if v, _ := db.get("hotline/acme"); v != "02471001000" {
		t.Fatalf("hotline/acme = %q", v)
	}
	if rec := call(t, srv, "GET", "/api/v1/pbx/dids", acmeAdmin, ""); !strings.Contains(rec.Body.String(), "02471001000") {
		t.Fatalf("admin acme phải thấy số được nạp: %s", rec.Body.String())
	}
	if rec := callAs(t, srv, "GET", "/api/v1/integration/numbers", key, "acme", ""); !strings.Contains(rec.Body.String(), `"number":"02471001000","kind":"hotline","outbound":true`) {
		t.Fatalf("CRM phải đọc được số của acme: %d %s", rec.Code, rec.Body.String())
	}
	if rec := callAs(t, srv, "GET", "/api/v1/integration/verify", key, "acme", ""); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "acme") {
		t.Fatalf("key nền tảng + header phải thành tenant acme: %d %s", rec.Code, rec.Body.String())
	}

	// Bị chặn: tenant không tồn tại, nhân viên, admin tenant khác.
	for name, c := range map[string]struct{ tok, tenant string }{
		"tenant lạ": {platform, "khong-co"}, "agent": {agent, "acme"}, "admin acme sang default": {acmeAdmin, "default"},
	} {
		if rec := callAs(t, srv, "GET", "/api/v1/pbx/dids", c.tok, c.tenant, ""); rec.Code != http.StatusForbidden {
			t.Fatalf("%s phải 403, nhận %d", name, rec.Code)
		}
	}

	// Số thêm sau không đổi số gọi ra; gỡ số gọi ra thì chuyển sang số còn lại.
	callAs(t, srv, "POST", "/api/v1/pbx/dids", platform, "acme", `{"number":"02471002000","kind":"hotline","trunk":"vt"}`)
	if v, _ := db.get("hotline/acme"); v != "02471001000" {
		t.Fatalf("thêm số sau không được đổi số gọi ra: %q", v)
	}
	callAs(t, srv, "DELETE", "/api/v1/pbx/dids/02471001000", platform, "acme", "")
	if v, _ := db.get("hotline/acme"); v != "02471002000" {
		t.Fatalf("gỡ số gọi ra phải chuyển sang số còn lại: %q", v)
	}
	// Gỡ số cuối: xóa hotline/acme, cuộc gọi ra lùi về VIETTEL_HOTLINE.
	callAs(t, srv, "DELETE", "/api/v1/pbx/dids/02471002000", platform, "acme", "")
	if _, ok := db.get("hotline/acme"); ok {
		t.Fatal("gỡ hotline cuối phải xóa hotline/acme")
	}
}
