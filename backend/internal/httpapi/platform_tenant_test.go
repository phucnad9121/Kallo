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

func TestIntegrationKeyEnsuresTenant(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()), WithTokenManager(tm), WithAstDB(&fakeAstDB{kv: map[string]string{}}),
		WithTenants(repository.NewMemoryTenantStore(), &provisioning.QueueProvisioner{OutPath: t.TempDir() + "/queues.conf"}))
	platform, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	key := decodeAs[struct{ Key string }](t, call(t, srv, "POST", "/api/v1/integration/api-keys", platform, `{"name":"CRM"}`)).Key

	if rec := call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"spa-ha-noi","name":"Spa Hà Nội"}`); rec.Code != http.StatusCreated {
		t.Fatalf("lần đầu phải tạo: %d %s", rec.Code, rec.Body.String())
	}
	if rec := call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"spa-ha-noi","name":"Spa Hà Nội"}`); rec.Code != http.StatusOK {
		t.Fatalf("gọi lại phải 200: %d", rec.Code)
	}
	if rec := callAs(t, srv, "GET", "/api/v1/integration/verify", key, "spa-ha-noi", ""); rec.Code != http.StatusOK {
		t.Fatalf("sau khi đăng ký, header phải dùng được: %d", rec.Code)
	}
	if rec := call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"default"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("không được đăng ký đè tenant mặc định: %d", rec.Code)
	}
	if rec := call(t, srv, "POST", "/api/v1/integration/tenants", platform, `{"id":"x1"}`); rec.Code != http.StatusForbidden {
		t.Fatalf("chỉ API key nền tảng được dùng: %d", rec.Code)
	}
}

func TestPlatformDeletesTenant(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	db := &fakeAstDB{kv: map[string]string{}}
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()), WithTokenManager(tm), WithAstDB(db),
		WithTenants(repository.NewMemoryTenantStore(), &provisioning.QueueProvisioner{OutPath: t.TempDir() + "/queues.conf"}))
	platform, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	call(t, srv, "POST", "/api/v1/tenants", platform, `{"id":"acme","name":"ACME","admin_email":"a@acme.vn","admin_password":"AcmePass12345"}`)
	call(t, srv, "POST", "/api/v1/pbx/trunks", platform, `{"name":"vt","provider":"viettel","host":"1.2.3.4","port":5060,"auth_mode":"ip","codecs":"alaw"}`)
	callAs(t, srv, "POST", "/api/v1/pbx/dids", platform, "acme", `{"number":"02471001000","kind":"hotline","trunk":"vt"}`)
	callAs(t, srv, "POST", "/api/v1/extensions", platform, "acme", `{"number":"101","display_name":"Lan"}`)

	for name, c := range map[string]struct{ path, body string; want int }{
		"thiếu xác nhận":     {"/api/v1/tenants/acme", `{}`, http.StatusBadRequest},
		"xác nhận sai mã":    {"/api/v1/tenants/acme", `{"confirm":"acm"}`, http.StatusBadRequest},
		"tenant mặc định":    {"/api/v1/tenants/default", `{"confirm":"default"}`, http.StatusBadRequest},
		"tenant không tồn tại": {"/api/v1/tenants/khong-co", `{"confirm":"khong-co"}`, http.StatusNotFound},
	} {
		if rec := call(t, srv, "DELETE", c.path, platform, c.body); rec.Code != c.want {
			t.Fatalf("%s: muốn %d, nhận %d", name, c.want, rec.Code)
		}
	}
	if rec := call(t, srv, "DELETE", "/api/v1/tenants/acme", platform, `{"confirm":"acme"}`); rec.Code != http.StatusNoContent {
		t.Fatalf("xoá: %d %s", rec.Code, rec.Body.String())
	}
	if _, ok := db.get("did/02471001000"); ok {
		t.Fatal("số của tenant đã xoá phải rời AstDB")
	}
	if _, ok := db.get("hotline/acme"); ok {
		t.Fatal("hotline/acme phải bị xoá")
	}
	if rec := callAs(t, srv, "GET", "/api/v1/extensions", platform, "acme", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("tenant đã xoá không còn thao tác được: %d", rec.Code)
	}
	// Tạo lại cùng mã không vướng số cũ.
	if rec := call(t, srv, "POST", "/api/v1/tenants", platform, `{"id":"acme","name":"ACME","admin_email":"b@acme.vn","admin_password":"AcmePass12345"}`); rec.Code != http.StatusCreated {
		t.Fatalf("tạo lại: %d", rec.Code)
	}
	if rec := callAs(t, srv, "GET", "/api/v1/pbx/dids", platform, "acme", ""); strings.Contains(rec.Body.String(), "02471001000") {
		t.Fatal("tenant tạo lại không được thừa hưởng số cũ")
	}
}

// Chỉ tenant CRM đã đăng ký (hoặc đã gọi tới) mới mang source "crm"; tenant gõ mã tay giữ "manual".
func TestTenantSourceMarksCRMWorkspaces(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()), WithTokenManager(tm), WithAstDB(&fakeAstDB{kv: map[string]string{}}),
		WithTenants(repository.NewMemoryTenantStore(), &provisioning.QueueProvisioner{OutPath: t.TempDir() + "/queues.conf"}))
	platform, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	key := decodeAs[struct{ Key string }](t, call(t, srv, "POST", "/api/v1/integration/api-keys", platform, `{"name":"CRM"}`)).Key
	sources := func() map[string]string {
		out := map[string]string{}
		for _, v := range decodeAs[[]repository.Tenant](t, call(t, srv, "GET", "/api/v1/tenants", platform, "")) {
			out[v.ID] = v.Source
		}
		return out
	}

	call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"9054270a68364bf69253f25c1ce7da84","name":"Marriott"}`)
	call(t, srv, "POST", "/api/v1/tenants", platform, `{"id":"spa","name":"Spa","admin_email":"a@spa.vn","admin_password":"SpaPass12345"}`)
	call(t, srv, "POST", "/api/v1/tenants", platform, `{"id":"old-ws","name":"Old","admin_email":"a@old.vn","admin_password":"OldPass12345"}`)
	if s := sources(); s["9054270a68364bf69253f25c1ce7da84"] != "crm" || s["spa"] != "manual" || s["old-ws"] != "manual" {
		t.Fatalf("nguồn ban đầu sai: %v", s)
	}
	// Nhà vận hành thao tác thay không đổi nguồn; chỉ khi CRM gọi tới mới đánh dấu.
	callAs(t, srv, "GET", "/api/v1/extensions", platform, "spa", "")
	callAs(t, srv, "GET", "/api/v1/integration/verify", key, "old-ws", "")
	call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"spa","name":"Spa"}`)
	if s := sources(); s["old-ws"] != "crm" || s["spa"] != "crm" {
		t.Fatalf("CRM gọi tới phải đánh dấu crm: %v", s)
	}
}

// Danh sách doanh nghiệp đếm số và máy nhánh, để dashboard đánh dấu doanh nghiệp còn chờ cấp.
func TestListTenantsCountsProvisioning(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()), WithTokenManager(tm), WithAstDB(&fakeAstDB{kv: map[string]string{}}),
		WithTenants(repository.NewMemoryTenantStore(), &provisioning.QueueProvisioner{OutPath: t.TempDir() + "/queues.conf"}))
	platform, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	key := decodeAs[struct{ Key string }](t, call(t, srv, "POST", "/api/v1/integration/api-keys", platform, `{"name":"CRM"}`)).Key
	call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"ws-new","name":"Mới"}`)
	call(t, srv, "POST", "/api/v1/integration/tenants", key, `{"id":"ws-ready","name":"Đủ"}`)
	call(t, srv, "POST", "/api/v1/pbx/trunks", platform, `{"name":"vt","provider":"viettel","host":"1.2.3.4","port":5060,"auth_mode":"ip","codecs":"alaw"}`)
	if rec := callAs(t, srv, "POST", "/api/v1/pbx/dids", platform, "ws-ready", `{"number":"02471001000","kind":"hotline","trunk":"vt"}`); rec.Code != http.StatusCreated {
		t.Fatalf("thêm số: %d %s", rec.Code, rec.Body.String())
	}
	if rec := callAs(t, srv, "POST", "/api/v1/extensions", platform, "ws-ready", `{"number":"101","display_name":"Máy 101"}`); rec.Code != http.StatusCreated {
		t.Fatalf("thêm máy nhánh: %d %s", rec.Code, rec.Body.String())
	}
	got := map[string][2]int{}
	for _, v := range decodeAs[[]struct {
		ID         string
		DIDs       int `json:"dids"`
		Extensions int `json:"extensions"`
	}](t, call(t, srv, "GET", "/api/v1/tenants", platform, "")) {
		got[v.ID] = [2]int{v.DIDs, v.Extensions}
	}
	if got["ws-new"] != [2]int{0, 0} || got["ws-ready"] != [2]int{1, 1} {
		t.Fatalf("đếm sai: %v", got)
	}
}
