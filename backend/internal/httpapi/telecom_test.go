package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

func telecomDo(t *testing.T, srv http.Handler, tok, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tok)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	return rec
}

func TestTelecomConfigFlow(t *testing.T) {
	tm := auth.NewTokenManager("test-secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	srv := NewServer(nil, WithTokenManager(tm))

	cases := []struct {
		method, path, body string
		want               int
	}{
		{"POST", "/api/v1/pbx/trunks", `{"name":"Bad Name","host":"x","auth_mode":"ip"}`, 400},
		{"POST", "/api/v1/pbx/trunks", `{"name":"vt","host":"sip.vt.vn","auth_mode":"register"}`, 400},
		{"POST", "/api/v1/pbx/trunks", `{"name":"vt","provider":"Viettel","host":"sip.vt.vn","auth_mode":"register","username":"u","password":"secret"}`, 201},
		{"POST", "/api/v1/pbx/trunks", `{"name":"vt","host":"sip.vt.vn","auth_mode":"ip"}`, 409},
		{"POST", "/api/v1/pbx/dids", `{"number":"19001234","kind":"hotline","trunk":"missing"}`, 400},
		{"POST", "/api/v1/pbx/dids", `{"number":"19001234","kind":"hotline","trunk":"vt"}`, 201},
		{"PUT", "/api/v1/pbx/routes/inbound", `{"did":"999","target_type":"queue","target":"sales"}`, 400},
		{"PUT", "/api/v1/pbx/routes/inbound", `{"did":"19001234","target_type":"queue","target":"sales"}`, 200},
		{"POST", "/api/v1/pbx/routes/outbound", `{"prefix":"09X.","trunk":"vt","caller_id":"19001234"}`, 201},
		{"DELETE", "/api/v1/pbx/trunks/vt", ``, 409},
	}
	for _, c := range cases {
		if rec := telecomDo(t, srv, tok, c.method, c.path, c.body); rec.Code != c.want {
			t.Fatalf("%s %s %s = %d, want %d (%s)", c.method, c.path, c.body, rec.Code, c.want, rec.Body.String())
		}
	}

	// Mật khẩu trunk không được trả ra API
	if rec := telecomDo(t, srv, tok, "GET", "/api/v1/pbx/trunks", ""); strings.Contains(rec.Body.String(), "secret") {
		t.Fatalf("trunk password leaked: %s", rec.Body.String())
	}

	var pv map[string]string
	_ = json.Unmarshal(telecomDo(t, srv, tok, "GET", "/api/v1/pbx/config-preview", "").Body.Bytes(), &pv)
	prev := pv["pjsip"] + pv["extensions"]
	for _, want := range []string{"type=registration", "exten => 19001234,1,Queue(sales)", "exten => _09X.,1,Set(CALLERID(num)=19001234)", "Dial(PJSIP/${EXTEN}@vt,60)"} {
		if !strings.Contains(prev, want) {
			t.Fatalf("preview missing %q: %s", want, prev)
		}
	}
	if strings.Contains(prev, "secret") {
		t.Fatalf("preview leaked password")
	}

	// Xóa DID kéo theo định tuyến vào
	telecomDo(t, srv, tok, "DELETE", "/api/v1/pbx/dids/19001234", "")
	if body := telecomDo(t, srv, tok, "GET", "/api/v1/pbx/routes/inbound", "").Body.String(); strings.TrimSpace(body) != "[]" {
		t.Fatalf("inbound route not removed: %s", body)
	}
}
