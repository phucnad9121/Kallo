package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/service"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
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
	if rr.Code != 200 || def != domain.DefaultPrivacy() {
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
	if err := (&service.Service{Privacy: srv.privacy}).CheckEnabled("t1"); !errors.Is(err, service.ErrDisabled) {
		t.Fatalf("phải báo AI đã tắt, got %v", err)
	}
}

type brokenPrivacyStore struct{ repository.PrivacyStore }

func (brokenPrivacyStore) GetPrivacy(string) (domain.PrivacySettings, error) {
	return domain.PrivacySettings{}, errors.New("db down")
}

// Đọc cài đặt lỗi thì không được gửi dữ liệu ra ngoài.
func TestAIPolicyFailsClosed(t *testing.T) {
	if err := (&service.Service{Privacy: brokenPrivacyStore{}}).CheckEnabled("t1"); err == nil {
		t.Fatal("phải chặn AI khi đọc cài đặt lỗi")
	}
}

// Tắt AI rồi khởi động lại backend: vẫn tắt, và thông báo ghi âm được đẩy lại sang Asterisk.
func TestPrivacySurvivesRestart(t *testing.T) {
	db := repository.NewMemoryPrivacyStore()
	tm := auth.NewTokenManager("secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "a", TenantID: "t1", Role: "admin"}, time.Hour)
	first := NewServer(nil, WithTokenManager(tm), WithPrivacyStore(db))
	req := httptest.NewRequest(http.MethodPut, "/api/v1/pbx/privacy", bytes.NewBufferString(`{"recording_notice":false,"ai_enabled":false,"redact_pii":true}`))
	req.Header.Set("Authorization", "Bearer "+tok)
	rr := httptest.NewRecorder()
	first.ServeHTTP(rr, req)
	if rr.Code != 200 {
		t.Fatalf("PUT expected 200, got %d", rr.Code)
	}

	sync := &fakeBlacklistSyncer{}
	second := NewServer(nil, WithTokenManager(tm), WithPrivacyStore(db), WithBlacklistSyncer(sync))
	if err := (&service.Service{Privacy: second.privacy}).CheckEnabled("t1"); !errors.Is(err, service.ErrDisabled) {
		t.Fatal("AI tự bật lại sau khi khởi động lại")
	}
	if err := second.SyncPrivacy(context.Background()); err != nil || sync.puts["pbx/t1/rec_notice"] != "0" {
		t.Fatalf("chưa đẩy lại rec_notice: %v %+v", err, sync.puts)
	}
}
