package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestHealthEndpoint(t *testing.T) {
	srv := NewServer(nil)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), `"status":"ok"`) {
		t.Fatalf("unexpected body: %s", rec.Body.String())
	}
	if rec.Header().Get("Access-Control-Allow-Origin") == "" {
		t.Fatalf("missing CORS header")
	}
}

func TestLoginBcryptAndRateLimit(t *testing.T) {
	st := repository.NewMemoryStore()
	hash, _ := auth.HashPassword("StrongPass123")
	_ = st.SaveUser(domain.User{ID: "u1", TenantID: "default", Email: "admin@kallo.local", PasswordHash: hash, Role: "admin"})
	srv := NewServer(nil, WithStore(st))

	// Đúng mật khẩu -> 200 kèm access_token
	reqOK := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{"email":"admin@kallo.local","password":"StrongPass123"}`))
	reqOK.RemoteAddr = "10.0.0.1:1234"
	recOK := httptest.NewRecorder()
	srv.ServeHTTP(recOK, reqOK)
	if recOK.Code != http.StatusOK || !strings.Contains(recOK.Body.String(), `"access_token"`) {
		t.Fatalf("expected 200 login, got %d: %s", recOK.Code, recOK.Body.String())
	}

	// Quá giới hạn thử đăng nhập -> 429
	got429 := false
	for i := 0; i < 12; i++ {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{"email":"admin@kallo.local","password":"wrong"}`))
		req.RemoteAddr = "10.0.0.2:1234"
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		if rec.Code == http.StatusTooManyRequests {
			got429 = true
			break
		}
	}
	if !got429 {
		t.Fatal("expected 429 Too Many Requests after exceeding login rate limit")
	}
}

// Sau reverse proxy mọi kết nối đều từ một IP nội bộ: giới hạn phải tính theo từng người dùng thật.
func TestLoginRateLimitBehindProxy(t *testing.T) {
	srv := NewServer(nil, WithStore(repository.NewMemoryStore()))
	login := func(forwarded string) int {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{"email":"a@kallo.local","password":"wrong"}`))
		req.RemoteAddr = "172.18.0.5:1234"
		req.Header.Set("X-Forwarded-For", forwarded)
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		return rec.Code
	}
	last := 0
	for i := 0; i < 11; i++ {
		last = login("203.0.113.7")
	}
	if last != http.StatusTooManyRequests {
		t.Fatalf("thử quá nhiều lần: mong đợi 429, nhận %d", last)
	}
	if code := login("203.0.113.8"); code != http.StatusUnauthorized {
		t.Fatalf("người khác không được bị chặn theo: nhận %d", code)
	}
}
