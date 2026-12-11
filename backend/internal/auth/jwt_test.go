package auth

import (
	"errors"
	"testing"
	"time"
)

func TestJWTValidInvalidAndExpired(t *testing.T) {
	base := time.Date(2026, 12, 11, 10, 0, 0, 0, time.UTC)
	tm := NewTokenManager("super-secret")
	tm.now = func() time.Time { return base }

	tok, err := tm.Sign(Claims{Sub: "u1", TenantID: "t1", Role: "admin"}, time.Hour)
	if err != nil {
		t.Fatalf("Sign: %v", err)
	}

	got, err := tm.Verify(tok)
	if err != nil {
		t.Fatalf("Verify valid token: %v", err)
	}
	if got.Sub != "u1" || got.TenantID != "t1" || got.Role != "admin" {
		t.Fatalf("unexpected claims: %+v", got)
	}
	if !HasRole(got.Role, "admin", "supervisor") || HasRole(got.Role, "agent") {
		t.Fatalf("unexpected HasRole behavior")
	}

	// Token bị sửa chữ ký
	if _, err := tm.Verify(tok + "x"); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken, got %v", err)
	}

	// Token hết hạn
	tm.now = func() time.Time { return base.Add(2 * time.Hour) }
	if _, err := tm.Verify(tok); !errors.Is(err, ErrExpiredToken) {
		t.Fatalf("expected ErrExpiredToken, got %v", err)
	}
}
