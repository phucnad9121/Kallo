package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestVoiceTokenStoreLifecycle(t *testing.T) {
	sync := &fakeBlacklistSyncer{}
	v := newVoiceTokenStore("ws://pbx/ws", time.Hour)
	v.syncer = sync
	now := time.Date(2026, 12, 14, 8, 0, 0, 0, time.UTC)
	v.now = func() time.Time { return now }
	ctx := context.Background()

	t1, err := v.issue(ctx, "t1", "101")
	if err != nil || t1.Password == "" || !t1.ExpiresAt.Equal(now.Add(time.Hour)) || t1.Server != "ws://pbx/ws" {
		t.Fatalf("issue: %+v %v", t1, err)
	}
	var obj map[string]string
	if err := json.Unmarshal([]byte(sync.puts["kallo/auth/tok-t1-101"]), &obj); err != nil ||
		obj["type"] != "auth" || obj["auth_type"] != "digest" || obj["username"] != "101" || obj["password"] != t1.Password {
		t.Fatalf("astdb object sai: %q (%v)", sync.puts["kallo/auth/tok-t1-101"], err)
	}

	// Tab khác xin trong lúc token còn nhiều hạn: dùng chung, không đổi mật khẩu.
	now = now.Add(30 * time.Minute)
	if t2, _ := v.issue(ctx, "t1", "101"); t2.Password != t1.Password {
		t.Fatalf("token còn hạn phải được dùng lại")
	}
	// Còn dưới 1/4 thời hạn: cấp mật khẩu mới.
	now = now.Add(20 * time.Minute)
	t3, _ := v.issue(ctx, "t1", "101")
	if t3.Password == t1.Password || !t3.ExpiresAt.Equal(now.Add(time.Hour)) {
		t.Fatalf("gần hết hạn phải cấp token mới: %+v", t3)
	}

	// Chưa hết hạn: không thu hồi. Hết hạn: xóa khỏi AstDB.
	if n := v.revokeExpired(ctx); n != 0 {
		t.Fatalf("không được thu hồi token còn hạn, đã thu hồi %d", n)
	}
	now = now.Add(time.Hour)
	if n := v.revokeExpired(ctx); n != 1 || len(sync.dels) != 1 || sync.dels[0] != "kallo/auth/tok-t1-101" {
		t.Fatalf("thu hồi sai: n=%d dels=%v", n, sync.dels)
	}
}

func TestVoiceTokenEndpointAuthorization(t *testing.T) {
	store := repository.NewMemoryStore()
	store.SetAgentExtension("t1", "u-agent", "102")
	tm := auth.NewTokenManager("test-secret")
	srv := NewServer(nil, WithStore(store), WithTokenManager(tm),
		WithVoiceTokens("ws://pbx/ws", time.Hour, &fakeBlacklistSyncer{}))
	tok := func(sub, role string) string {
		s, _ := tm.Sign(auth.Claims{Sub: sub, TenantID: "t1", Role: role}, time.Hour)
		return s
	}
	call := func(bearer, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/voice-token", strings.NewReader(body))
		if bearer != "" {
			req.Header.Set("Authorization", "Bearer "+bearer)
		}
		rr := httptest.NewRecorder()
		srv.ServeHTTP(rr, req)
		return rr
	}

	cases := []struct {
		name, bearer, body string
		code               int
		ext                string
	}{
		{"chưa đăng nhập", "", `{}`, http.StatusUnauthorized, ""},
		{"agent lấy máy nhánh của mình", tok("u-agent", "agent"), ``, http.StatusOK, "102"},
		{"agent xin máy nhánh người khác", tok("u-agent", "agent"), `{"extension":"101"}`, http.StatusForbidden, ""},
		{"agent chưa được gán", tok("u-new", "agent"), `{}`, http.StatusForbidden, ""},
		{"admin chọn máy nhánh", tok("u-admin", "admin"), `{"extension":"101"}`, http.StatusOK, "101"},
		{"supervisor sai định dạng", tok("u-sup", "supervisor"), `{"extension":"10a"}`, http.StatusBadRequest, ""},
	}
	for _, c := range cases {
		rr := call(c.bearer, c.body)
		if rr.Code != c.code {
			t.Fatalf("%s: mong đợi %d, nhận %d %s", c.name, c.code, rr.Code, rr.Body.String())
		}
		if c.code == http.StatusOK {
			var vt VoiceToken
			_ = json.Unmarshal(rr.Body.Bytes(), &vt)
			if vt.Extension != c.ext || vt.Password == "" || rr.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("%s: phản hồi sai %+v cache=%q", c.name, vt, rr.Header().Get("Cache-Control"))
			}
		}
	}

	// Không có kết nối Asterisk: báo 503 thay vì cấp token vô dụng.
	noAMI := NewServer(nil, WithStore(store), WithTokenManager(tm))
	req := httptest.NewRequest(http.MethodPost, "/api/v1/voice-token", strings.NewReader(`{"extension":"101"}`))
	req.Header.Set("Authorization", "Bearer "+tok("u-admin", "admin"))
	rr := httptest.NewRecorder()
	noAMI.ServeHTTP(rr, req)
	if rr.Code != http.StatusServiceUnavailable {
		t.Fatalf("không có AMI phải trả 503, nhận %d", rr.Code)
	}
}
