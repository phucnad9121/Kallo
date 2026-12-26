package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestCustomersSharedInTenant(t *testing.T) {
	tm := auth.NewTokenManager("test-secret")
	srv := NewServer(nil, WithTokenManager(tm), WithCustomers(repository.NewMemoryCustomerStore()))
	call := func(tenant, role, method, path, body string) *httptest.ResponseRecorder {
		tok, _ := tm.Sign(auth.Claims{Sub: "u-" + role, TenantID: tenant, Role: role}, time.Hour)
		req := httptest.NewRequest(method, "/api/v1/customers"+path, strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+tok)
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, req)
		return w
	}
	list := func(tenant string) (out []domain.Customer) {
		_ = json.Unmarshal(call(tenant, "agent", "GET", "", "").Body.Bytes(), &out)
		return
	}
	expect := func(what string, w *httptest.ResponseRecorder, code int) {
		t.Helper()
		if w.Code != code {
			t.Fatalf("%s: %d %s, muốn %d", what, w.Code, w.Body, code)
		}
	}

	expect("thêm khách", call("t1", "agent", "POST", "", `{"name":"An","phone":"+84 901 234 567"}`), http.StatusCreated)
	expect("trùng số", call("t1", "agent", "POST", "", `{"name":"An 2","phone":"0901234567"}`), http.StatusConflict)
	expect("tenant khác dùng cùng số", call("t2", "agent", "POST", "", `{"name":"An","phone":"0901234567"}`), http.StatusCreated)
	expect("thiếu tên", call("t1", "agent", "POST", "", `{"name":" ","phone":"0902"}`), http.StatusBadRequest)
	expect("số sai", call("t1", "agent", "POST", "", `{"name":"B","phone":"abc"}`), http.StatusBadRequest)
	expect("hạng sai", call("t1", "agent", "POST", "", `{"name":"B","phone":"0902","tier":"X"}`), http.StatusBadRequest)

	id := list("t1")[0].ID
	expect("ghi chú", call("t1", "agent", "POST", "/"+id+"/notes", `{"text":"hẹn gọi lại"}`), http.StatusCreated)
	expect("ghi chú rỗng", call("t1", "agent", "POST", "/"+id+"/notes", `{"text":" "}`), http.StatusBadRequest)
	expect("tenant khác ghi chú", call("t2", "admin", "POST", "/"+id+"/notes", `{"text":"x"}`), http.StatusNotFound)
	expect("tenant khác xóa", call("t2", "admin", "DELETE", "/"+id, ""), http.StatusNotFound)
	expect("nhân viên xóa", call("t1", "agent", "DELETE", "/"+id, ""), http.StatusForbidden)

	got := list("t1")
	if len(got) != 1 || got[0].Phone != "0901234567" || got[0].Tier != "Mới" || len(got[0].Notes) != 1 || got[0].Notes[0].CreatedBy != "u-agent" {
		t.Fatalf("danh bạ sai: %+v", got)
	}
	expect("giám sát xóa", call("t1", "supervisor", "DELETE", "/"+id, ""), http.StatusNoContent)
	if len(list("t1")) != 0 || len(list("t2")) != 1 {
		t.Fatal("xóa phải chỉ ảnh hưởng tenant của mình")
	}
}

// Số ẩn không gọi lại được nên không nằm trong danh sách; việc đã gọi lại còn nguyên sau khi khởi động lại.
func TestCallbacksHideUnknownAndSurviveRestart(t *testing.T) {
	calls, db, tm := repository.NewMemoryStore(), repository.NewMemoryCustomerStore(), auth.NewTokenManager("test-secret")
	for id, caller := range map[string]string{"c1": "0902", "c2": "<unknown>", "c3": "", "c4": "anonymous"} {
		_, _ = calls.UpsertCallLog(domain.CallLog{ID: id, LinkedID: id, TenantID: "t1", Caller: caller, Disposition: "NO_ANSWER", EndedAt: time.Now()})
	}
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "t1", Role: "agent"}, time.Hour)
	do := func(method, path string) (out []CallbackItem) {
		req := httptest.NewRequest(method, "/api/v1/callbacks"+path, nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		w := httptest.NewRecorder()
		NewServer(nil, WithTokenManager(tm), WithStore(calls), WithCustomers(db)).ServeHTTP(w, req)
		_ = json.Unmarshal(w.Body.Bytes(), &out)
		return
	}
	if got := do("GET", "?status=pending"); len(got) != 1 || got[0].CallID != "c1" {
		t.Fatalf("chờ gọi lại: %+v", got)
	}
	do("POST", "/c1/complete")
	if got := do("GET", "?status=pending"); len(got) != 0 {
		t.Fatalf("đã gọi lại mà vẫn chờ: %+v", got)
	}
	if got := do("GET", "?status=completed"); len(got) != 1 || got[0].CompletedBy != "u1" {
		t.Fatalf("đã gọi lại: %+v", got)
	}
}
