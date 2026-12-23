package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestPrivacySettings(t *testing.T) {
	tm := auth.NewTokenManager("secret")
	blSync := &fakeBlacklistSyncer{}
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()), WithTokenManager(tm), WithBlacklistSyncer(blSync))
	admin, _ := tm.Sign(auth.Claims{Sub: "a", TenantID: "t1", Role: "admin"}, time.Hour)
	agent, _ := tm.Sign(auth.Claims{Sub: "b", TenantID: "t1", Role: "agent"}, time.Hour)
	do := func(method, tok string, body any) *httptest.ResponseRecorder {
		var buf bytes.Buffer
		if body != nil {
			_ = json.NewEncoder(&buf).Encode(body)
		}
		req := httptest.NewRequest(method, "/api/v1/pbx/privacy", &buf)
		req.Header.Set("Authorization", "Bearer "+tok)
		rr := httptest.NewRecorder()
		srv.ServeHTTP(rr, req)
		return rr
	}

	var def PrivacySettings
	rr := do(http.MethodGet, admin, nil)
	_ = json.Unmarshal(rr.Body.Bytes(), &def)
	if rr.Code != 200 || def != defaultPrivacy() {
		t.Fatalf("mặc định sai: %d %+v", rr.Code, def)
	}
	if rr = do(http.MethodPut, agent, PrivacySettings{}); rr.Code != http.StatusForbidden {
		t.Fatalf("agent không được sửa, got %d", rr.Code)
	}
	if rr = do(http.MethodPut, admin, PrivacySettings{RecordingNotice: false, AIEnabled: false, RedactPII: true}); rr.Code != 200 {
		t.Fatalf("PUT expected 200, got %d", rr.Code)
	}
	if blSync.puts["pbx/t1/rec_notice"] != "0" {
		t.Fatalf("AstDB rec_notice chưa đồng bộ: %+v", blSync.puts)
	}
	if p := srv.privacy.AIPolicy("t1"); p != (ai.Policy{AIEnabled: false, RedactPII: true}) {
		t.Fatalf("policy sai: %+v", p)
	}
}
