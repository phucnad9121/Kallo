package httpapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/provisioning"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func call(t *testing.T, srv *Server, method, path, tok, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	return rec
}

func TestCreateTenantProvisionsQueues(t *testing.T) {
	st := repository.NewMemoryStore()
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	out := filepath.Join(t.TempDir(), "queues.conf")
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm),
		WithTenants(repository.NewMemoryTenantStore(), &provisioning.QueueProvisioner{OutPath: out}))
	platform, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	other, _ := tm.Sign(auth.Claims{Sub: "u2", TenantID: "acme", Role: "admin"}, time.Hour)

	body := `{"id":"acme","name":"ACME","admin_email":"admin@acme.vn","admin_password":"AcmePass12345"}`
	if rec := call(t, srv, "POST", "/api/v1/tenants", other, body); rec.Code != http.StatusForbidden {
		t.Fatalf("admin tenant khác phải bị chặn: %d", rec.Code)
	}
	if rec := call(t, srv, "POST", "/api/v1/tenants", platform, `{"id":"Bad ID","name":"x","admin_email":"a@b","admin_password":"0123456789"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("id sai phải 400: %d", rec.Code)
	}
	rec := call(t, srv, "POST", "/api/v1/tenants", platform, body)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"sip_domain":"acme.kallo.local"`) {
		t.Fatalf("tạo tenant: %d %s", rec.Code, rec.Body.String())
	}
	if rec := call(t, srv, "POST", "/api/v1/tenants", platform, body); rec.Code != http.StatusConflict {
		t.Fatalf("trùng tenant phải 409: %d", rec.Code)
	}
	// Admin mới đăng nhập được và chỉ thấy tenant của mình.
	login := httptest.NewRecorder()
	srv.ServeHTTP(login, httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(`{"email":"admin@acme.vn","password":"AcmePass12345"}`)))
	if login.Code != http.StatusOK {
		t.Fatalf("admin tenant mới không đăng nhập được: %d", login.Code)
	}
	// Queue cùng tên giữa hai tenant không đụng khóa chính.
	if rec := call(t, srv, "POST", "/api/v1/queues", platform, `{"name":"sales"}`); rec.Code != http.StatusCreated {
		t.Fatalf("queue sales của default: %d %s", rec.Code, rec.Body.String())
	}
	if rec := call(t, srv, "POST", "/api/v1/queues", other, `{"name":"vip"}`); rec.Code != http.StatusCreated {
		t.Fatalf("queue vip của acme: %d", rec.Code)
	}
	if rec := call(t, srv, "POST", "/api/v1/queues", other, `{"name":"x];inject"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("tên queue nguy hiểm phải 400: %d", rec.Code)
	}
	b, _ := os.ReadFile(out)
	conf := string(b)
	for _, want := range []string{"[acme-sales](queue-template)", "[acme-support](queue-template)", "[acme-vip](queue-template)"} {
		if !strings.Contains(conf, want) {
			t.Fatalf("queues.conf thiếu %s:\n%s", want, conf)
		}
	}
	if strings.Contains(conf, "\n[sales]") {
		t.Fatalf("queue tĩnh của default không được sinh lại:\n%s", conf)
	}
}

func TestDIDRoutingWritesAstDB(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	db := &fakeAstDB{kv: map[string]string{}}
	srv := NewServer(nil, WithTokenManager(tm), WithAstDB(db))
	acme, _ := tm.Sign(auth.Claims{Sub: "u2", TenantID: "acme", Role: "admin"}, time.Hour)
	beta, _ := tm.Sign(auth.Claims{Sub: "u3", TenantID: "beta", Role: "admin"}, time.Hour)
	trunk := `{"name":"vt","provider":"viettel","host":"1.2.3.4","port":5060,"auth_mode":"ip","codecs":"alaw"}`
	for _, tok := range []string{acme, beta} {
		if rec := call(t, srv, "POST", "/api/v1/pbx/trunks", tok, trunk); rec.Code != http.StatusCreated {
			t.Fatalf("trunk: %d %s", rec.Code, rec.Body.String())
		}
	}
	did := `{"number":"02471001000","kind":"hotline","trunk":"vt"}`
	if rec := call(t, srv, "POST", "/api/v1/pbx/dids", acme, did); rec.Code != http.StatusCreated {
		t.Fatalf("did: %d %s", rec.Code, rec.Body.String())
	}
	if rec := call(t, srv, "POST", "/api/v1/pbx/dids", beta, did); rec.Code != http.StatusConflict {
		t.Fatalf("DID của tenant khác phải 409: %d", rec.Code)
	}
	if v, _ := db.get("did/02471001000"); v != "acme" {
		t.Fatalf("did/02471001000 = %q", v)
	}
	if rec := call(t, srv, "PUT", "/api/v1/pbx/routes/inbound", acme, `{"did":"02471001000","target_type":"queue","target":"sales"}`); rec.Code != http.StatusOK {
		t.Fatalf("route: %d %s", rec.Code, rec.Body.String())
	}
	if v, _ := db.get("didroute/02471001000"); v != "queue:sales" {
		t.Fatalf("didroute = %q", v)
	}
	if rec := call(t, srv, "PUT", "/api/v1/pbx/routes/inbound", acme, `{"did":"02471001000","target_type":"extension","target":"1${X}"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("đích lạ phải 400: %d", rec.Code)
	}
	// Tenant khác xóa số không phải của mình: không đụng AstDB.
	call(t, srv, "DELETE", "/api/v1/pbx/dids/02471001000", beta, "")
	if _, ok := db.get("did/02471001000"); !ok {
		t.Fatal("tenant khác không được xóa DID")
	}
	call(t, srv, "DELETE", "/api/v1/pbx/dids/02471001000", acme, "")
	if _, ok := db.get("did/02471001000"); ok {
		t.Fatal("xóa DID phải xóa AstDB")
	}
}

func TestTelecomConfigSurvivesRestart(t *testing.T) {
	tm := auth.NewTokenManager("test-secret-for-tenants-0123456789abcdef")
	ps := repository.NewMemoryPBXConfigStore()
	srv := NewServer(nil, WithTokenManager(tm), WithPBXConfigStore(ps))
	acme, _ := tm.Sign(auth.Claims{Sub: "u2", TenantID: "acme", Role: "admin"}, time.Hour)
	call(t, srv, "POST", "/api/v1/pbx/trunks", acme, `{"name":"vt","provider":"viettel","host":"1.2.3.4","auth_mode":"register","username":"u","password":"trunk-secret"}`)
	call(t, srv, "POST", "/api/v1/pbx/dids", acme, `{"number":"02471001000","kind":"hotline","trunk":"vt"}`)
	call(t, srv, "PUT", "/api/v1/pbx/routes/inbound", acme, `{"did":"02471001000","target_type":"extension","target":"101"}`)
	call(t, srv, "POST", "/api/v1/pbx/routes/outbound", acme, `{"prefix":"0X.","trunk":"vt"}`)

	// "Khởi động lại": server mới cùng kho, nạp lại rồi đẩy AstDB.
	db := &fakeAstDB{kv: map[string]string{}}
	srv2 := NewServer(nil, WithTokenManager(tm), WithPBXConfigStore(ps), WithAstDB(db))
	n, err := srv2.LoadTelecom(context.Background())
	if err != nil || n != 1 {
		t.Fatalf("LoadTelecom = %d, %v", n, err)
	}
	if v, _ := db.get("did/02471001000"); v != "acme" {
		t.Fatalf("did = %q", v)
	}
	if v, _ := db.get("didroute/02471001000"); v != "extension:101" {
		t.Fatalf("didroute = %q", v)
	}
	for path, want := range map[string]string{"/api/v1/pbx/trunks": `"name":"vt"`, "/api/v1/pbx/dids": "02471001000", "/api/v1/pbx/routes/outbound": `"prefix":"0X."`} {
		rec := call(t, srv2, "GET", path, acme, "")
		if !strings.Contains(rec.Body.String(), want) {
			t.Fatalf("%s sau khởi động lại thiếu %s: %s", path, want, rec.Body.String())
		}
		if strings.Contains(rec.Body.String(), "trunk-secret") {
			t.Fatalf("%s lộ mật khẩu trunk", path)
		}
	}
	// Số DID vẫn thuộc acme: tenant khác không gán trùng được.
	beta, _ := tm.Sign(auth.Claims{Sub: "u3", TenantID: "beta", Role: "admin"}, time.Hour)
	call(t, srv2, "POST", "/api/v1/pbx/trunks", beta, `{"name":"vt","provider":"viettel","host":"1.2.3.4","auth_mode":"ip"}`)
	if rec := call(t, srv2, "POST", "/api/v1/pbx/dids", beta, `{"number":"02471001000","kind":"hotline","trunk":"vt"}`); rec.Code != http.StatusConflict {
		t.Fatalf("DID trùng sau khởi động lại phải 409: %d", rec.Code)
	}
}
