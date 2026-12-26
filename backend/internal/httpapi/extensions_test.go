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
)

type fakeReloader struct{ count int }

func (f *fakeReloader) ReloadPJSIP(_ context.Context) error {
	f.count++
	return nil
}

func TestCreateExtensionProvisionsPJSIP(t *testing.T) {
	tm := auth.NewTokenManager("test-secret")
	adminTok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	agentTok, _ := tm.Sign(auth.Claims{Sub: "u2", TenantID: "default", Role: "agent"}, time.Hour)

	outFile := filepath.Join(t.TempDir(), "pjsip_generated.conf")
	reloader := &fakeReloader{}
	srv := NewServer(nil,
		WithTokenManager(tm),
		WithProvisioner(&provisioning.PJSIPProvisioner{OutPath: outFile, Reloader: reloader}),
	)

	// Agent không được phép tạo extension -> 403
	reqForbidden := httptest.NewRequest(http.MethodPost, "/api/v1/extensions", strings.NewReader(`{"number":"104","display_name":"Ext 104"}`))
	reqForbidden.Header.Set("Authorization", "Bearer "+agentTok)
	recForbidden := httptest.NewRecorder()
	srv.ServeHTTP(recForbidden, reqForbidden)
	if recForbidden.Code != http.StatusForbidden {
		t.Fatalf("agent create status = %d, want 403", recForbidden.Code)
	}

	// Admin tạo extension 104 -> 201, sinh file PJSIP và gọi ReloadPJSIP
	req := httptest.NewRequest(http.MethodPost, "/api/v1/extensions", strings.NewReader(`{"number":"104","display_name":"Ext 104"}`))
	req.Header.Set("Authorization", "Bearer "+adminTok)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("admin create status = %d, want 201: %s", rec.Code, rec.Body.String())
	}
	raw, err := os.ReadFile(outFile)
	if err != nil || !strings.Contains(string(raw), "[104@default.kallo.local](webrtc-endpoint-template)") {
		t.Fatalf("pjsip_generated.conf missing 104: err=%v content=%s", err, string(raw))
	}
	if reloader.count != 1 {
		t.Fatalf("ReloadPJSIP count = %d, want 1", reloader.count)
	}

	// Số ngoài 1XX không gọi tới được nên bị từ chối; tên không chèn được cấu hình vào file PJSIP.
	create := func(body string) int {
		r := httptest.NewRequest(http.MethodPost, "/api/v1/extensions", strings.NewReader(body))
		r.Header.Set("Authorization", "Bearer "+adminTok)
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, r)
		return w.Code
	}
	for _, bad := range []string{"1099", "99", "abc", `10\n[x]`} {
		if code := create(`{"number":"` + bad + `","display_name":"X"}`); code != http.StatusBadRequest {
			t.Fatalf("số %q: %d, muốn 400", bad, code)
		}
	}
	if code := create(`{"number":"105","display_name":"Lan; \"A\"\n[evil]\ntype=endpoint"}`); code != http.StatusCreated {
		t.Fatalf("tạo 105: %d", code)
	}
	raw, _ = os.ReadFile(outFile)
	if strings.Contains(string(raw), "\n[evil]") || !strings.Contains(string(raw), `callerid="Lan A [evil] type=endpoint" <105>`) {
		t.Fatalf("tên hiển thị phá file cấu hình: %s", raw)
	}
}
