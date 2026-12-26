package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

var (
	ErrInvalidToken = errors.New("invalid token")
	ErrExpiredToken = errors.New("token expired")
)

type Claims struct {
	Sub      string `json:"sub"`
	TenantID string `json:"tenant_id"`
	Role     string `json:"role"` // admin | supervisor | agent
	Exp      int64  `json:"exp"`
}

type TokenManager struct {
	secret []byte
	now    func() time.Time
}

func NewTokenManager(secret string) *TokenManager {
	return &TokenManager{
		secret: []byte(secret),
		now:    func() time.Time { return time.Now().UTC() },
	}
}

// Derive tạo bộ ký khác cùng gốc bí mật: token của bên này không hợp lệ ở bên kia.
func (tm *TokenManager) Derive(purpose string) *TokenManager {
	return &TokenManager{secret: []byte(tm.signHS256("derive:" + purpose)), now: tm.now}
}

func (tm *TokenManager) Sign(c Claims, ttl time.Duration) (string, error) {
	c.Exp = tm.now().Add(ttl).Unix()
	hdrJSON := `{"alg":"HS256","typ":"JWT"}`
	payloadJSON, err := json.Marshal(c)
	if err != nil {
		return "", err
	}
	h := base64.RawURLEncoding.EncodeToString([]byte(hdrJSON))
	p := base64.RawURLEncoding.EncodeToString(payloadJSON)
	signingInput := h + "." + p
	sig := tm.signHS256(signingInput)
	return signingInput + "." + sig, nil
}

func (tm *TokenManager) Verify(token string) (Claims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return Claims{}, ErrInvalidToken
	}
	expected := tm.signHS256(parts[0] + "." + parts[1])
	if !hmac.Equal([]byte(parts[2]), []byte(expected)) {
		return Claims{}, ErrInvalidToken
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return Claims{}, ErrInvalidToken
	}
	var c Claims
	if err := json.Unmarshal(raw, &c); err != nil {
		return Claims{}, ErrInvalidToken
	}
	if tm.now().Unix() > c.Exp {
		return Claims{}, ErrExpiredToken
	}
	return c, nil
}

func (tm *TokenManager) signHS256(input string) string {
	mac := hmac.New(sha256.New, tm.secret)
	_, _ = mac.Write([]byte(input))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// HasRole kiểm tra role có nằm trong danh sách cho phép hay không.
func HasRole(role string, allowed ...string) bool {
	for _, a := range allowed {
		if role == a {
			return true
		}
	}
	return false
}
