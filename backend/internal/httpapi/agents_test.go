package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestAgentAssignmentFlow(t *testing.T) {
	store := repository.NewMemoryStore()
	tm := auth.NewTokenManager("test-secret")
	sync := &fakeBlacklistSyncer{}
	srv := NewServer(nil, WithStore(store), WithTokenManager(tm), WithVoiceTokens("ws://pbx/ws", time.Hour, sync))
	sign := func(role string) string {
		s, _ := tm.Sign(auth.Claims{Sub: "u-" + role, TenantID: "t1", Role: role}, time.Hour)
		return s
	}
	admin, sup := sign("admin"), sign("supervisor")
	do := func(method, path, tok string, body any) *httptest.ResponseRecorder {
		var buf bytes.Buffer
		if body != nil {
			_ = json.NewEncoder(&buf).Encode(body)
		}
		req := httptest.NewRequest(method, path, &buf)
		if tok != "" {
			req.Header.Set("Authorization", "Bearer "+tok)
		}
		rr := httptest.NewRecorder()
		srv.ServeHTTP(rr, req)
		return rr
	}
	login := func(email, pw string) string {
		rr := do(http.MethodPost, "/api/v1/auth/login", "", map[string]string{"email": email, "password": pw})
		var out map[string]string
		_ = json.Unmarshal(rr.Body.Bytes(), &out)
		return out["access_token"]
	}

	// Kiểm tra dữ liệu đầu vào.
	for name, body := range map[string]map[string]string{
		"thiếu tên":     {"email": "a@x.vn", "password": "12345678", "extension": "101"},
		"email sai":     {"name": "A", "email": "ax.vn", "password": "12345678", "extension": "101"},
		"mật khẩu ngắn": {"name": "A", "email": "a@x.vn", "password": "123", "extension": "101"},
		"vai trò admin": {"name": "A", "email": "a@x.vn", "password": "12345678", "extension": "101", "role": "admin"},
		"máy nhánh sai": {"name": "A", "email": "a@x.vn", "password": "12345678", "extension": "1a"},
	} {
		if rr := do(http.MethodPost, "/api/v1/agents", admin, body); rr.Code != http.StatusBadRequest {
			t.Fatalf("%s: mong đợi 400, nhận %d", name, rr.Code)
		}
	}

	// Phân quyền: supervisor xem được, không tạo được; agent không xem được.
	if rr := do(http.MethodPost, "/api/v1/agents", sup, map[string]string{"name": "A", "email": "a@x.vn", "password": "12345678", "extension": "101"}); rr.Code != http.StatusForbidden {
		t.Fatalf("supervisor tạo agent phải 403, nhận %d", rr.Code)
	}

	// Admin tạo agent; email được chuẩn hóa chữ thường.
	rr := do(http.MethodPost, "/api/v1/agents", admin, map[string]string{
		"name": "Nguyễn An", "email": "  An@Kallo.VN ", "password": "matkhau123", "extension": "101",
	})
	if rr.Code != http.StatusCreated {
		t.Fatalf("tạo agent: %d %s", rr.Code, rr.Body.String())
	}
	var created domain.Agent
	_ = json.Unmarshal(rr.Body.Bytes(), &created)
	if created.Email != "an@kallo.vn" || created.Role != "agent" || created.Extension != "101" {
		t.Fatalf("agent tạo ra sai: %+v", created)
	}

	// Trùng email hoặc trùng máy nhánh -> 409.
	if rr := do(http.MethodPost, "/api/v1/agents", admin, map[string]string{"name": "B", "email": "an@kallo.vn", "password": "12345678", "extension": "102"}); rr.Code != http.StatusConflict {
		t.Fatalf("trùng email phải 409, nhận %d", rr.Code)
	}
	if rr := do(http.MethodPost, "/api/v1/agents", admin, map[string]string{"name": "B", "email": "b@kallo.vn", "password": "12345678", "extension": "101", "role": "supervisor"}); rr.Code != http.StatusConflict {
		t.Fatalf("trùng máy nhánh phải 409, nhận %d", rr.Code)
	}
	if rr := do(http.MethodPost, "/api/v1/agents", admin, map[string]string{"name": "B", "email": "b@kallo.vn", "password": "12345678", "extension": "102", "role": "supervisor"}); rr.Code != http.StatusCreated {
		t.Fatalf("tạo supervisor: %d", rr.Code)
	}
	if rr := do(http.MethodGet, "/api/v1/agents", sign("agent"), nil); rr.Code != http.StatusForbidden {
		t.Fatalf("agent xem danh sách phải 403, nhận %d", rr.Code)
	}
	var list []domain.Agent
	_ = json.Unmarshal(do(http.MethodGet, "/api/v1/agents", sup, nil).Body.Bytes(), &list)
	if len(list) != 2 || list[0].Extension != "101" || list[1].Extension != "102" {
		t.Fatalf("danh sách sai: %+v", list)
	}

	// Agent đăng nhập bằng tài khoản vừa tạo và nhận token đúng máy nhánh được gán.
	agentJWT := login("an@kallo.vn", "matkhau123")
	if agentJWT == "" {
		t.Fatalf("agent không đăng nhập được")
	}
	var vt VoiceToken
	_ = json.Unmarshal(do(http.MethodPost, "/api/v1/voice-token", agentJWT, nil).Body.Bytes(), &vt)
	if vt.Extension != "101" || sync.puts["kallo/auth/tok-t1-101"] == "" {
		t.Fatalf("voice-token của agent sai: %+v", vt)
	}

	// Đổi sang máy nhánh đang có người dùng -> 409; đổi sang máy nhánh trống -> token cũ bị thu hồi.
	if rr := do(http.MethodPatch, "/api/v1/agents/"+created.ID, admin, map[string]string{"name": "Nguyễn An", "extension": "102"}); rr.Code != http.StatusConflict {
		t.Fatalf("đổi sang máy nhánh đã gán phải 409, nhận %d", rr.Code)
	}
	if rr := do(http.MethodPatch, "/api/v1/agents/"+created.ID, admin, map[string]string{"name": "Nguyễn Văn An", "extension": "103"}); rr.Code != http.StatusOK {
		t.Fatalf("đổi máy nhánh: %d %s", rr.Code, rr.Body.String())
	}
	if len(sync.dels) != 1 || sync.dels[0] != "kallo/auth/tok-t1-101" {
		t.Fatalf("token máy nhánh cũ phải bị thu hồi, dels=%v", sync.dels)
	}
	_ = json.Unmarshal(do(http.MethodPost, "/api/v1/voice-token", agentJWT, nil).Body.Bytes(), &vt)
	if vt.Extension != "103" {
		t.Fatalf("sau khi đổi, agent phải nhận máy nhánh 103, nhận %+v", vt)
	}
	if rr := do(http.MethodPatch, "/api/v1/agents/khong-co", admin, map[string]string{"name": "X", "extension": "104"}); rr.Code != http.StatusNotFound {
		t.Fatalf("sửa agent không tồn tại phải 404, nhận %d", rr.Code)
	}

	// Xóa: thu hồi token và tài khoản không đăng nhập được nữa.
	if rr := do(http.MethodDelete, "/api/v1/agents/"+created.ID, admin, nil); rr.Code != http.StatusNoContent {
		t.Fatalf("xóa agent: %d", rr.Code)
	}
	if sync.dels[len(sync.dels)-1] != "kallo/auth/tok-t1-103" {
		t.Fatalf("xóa agent phải thu hồi token máy nhánh 103, dels=%v", sync.dels)
	}
	if login("an@kallo.vn", "matkhau123") != "" {
		t.Fatalf("tài khoản đã xóa vẫn đăng nhập được")
	}
}
