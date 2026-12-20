package httpapi

import (
	"context"
	"net/http"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestRingGroupLifecycle(t *testing.T) {
	st := repository.NewMemoryStore()
	for _, n := range []string{"101", "102"} {
		_ = st.CreateExtension(domain.Extension{ID: "ext-acme-" + n, TenantID: "acme", Number: n, Active: true})
	}
	tm := auth.NewTokenManager("test-secret-for-ringgroup-0123456789abcd")
	db := &fakeAstDB{kv: map[string]string{}}
	ps := repository.NewMemoryPBXConfigStore()
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm), WithAstDB(db), WithPBXConfigStore(ps))
	acme, _ := tm.Sign(auth.Claims{Sub: "u", TenantID: "acme", Role: "admin"}, time.Hour)
	beta, _ := tm.Sign(auth.Claims{Sub: "b", TenantID: "beta", Role: "admin"}, time.Hour)

	steps := []struct {
		body string
		want int
	}{
		{`{"members":["101","999"]}`, http.StatusBadRequest},
		{`{"members":["101"],"strategy":"random"}`, http.StatusBadRequest},
		{`{"members":["101","101"]}`, http.StatusBadRequest},
		{`{"name":"Sales","members":["101","102"]}`, http.StatusCreated},
		{`{"name":"Sales","members":["102","101"],"strategy":"hunt","ring_timeout":15}`, http.StatusOK},
	}
	for _, s := range steps {
		if rec := call(t, srv, "PUT", "/api/v1/pbx/ring-groups/701", acme, s.body); rec.Code != s.want {
			t.Fatalf("PUT %s = %d, muốn %d: %s", s.body, rec.Code, s.want, rec.Body.String())
		}
	}
	if rec := call(t, srv, "PUT", "/api/v1/pbx/ring-groups/801", acme, `{"members":["101"]}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("số ngoài 7XX phải 400: %d", rec.Code)
	}
	if v, _ := db.get("rg/acme/701"); v != "hunt|15|102-101" {
		t.Fatalf("AstDB rg/acme/701 = %q", v)
	}
	if rec := call(t, srv, "PUT", "/api/v1/pbx/ring-groups/701", beta, `{"members":["101"]}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("tenant khác không dùng máy của acme: %d", rec.Code)
	}
	// DID định tuyến vào ring group; không xóa được nhóm đang dùng.
	call(t, srv, "POST", "/api/v1/pbx/trunks", acme, `{"name":"vt","provider":"viettel","host":"1.2.3.4","auth_mode":"ip"}`)
	call(t, srv, "POST", "/api/v1/pbx/dids", acme, `{"number":"02471001000","kind":"hotline","trunk":"vt"}`)
	if rec := call(t, srv, "PUT", "/api/v1/pbx/routes/inbound", acme, `{"did":"02471001000","target_type":"ringgroup","target":"702"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("ring group chưa có phải 400: %d", rec.Code)
	}
	if rec := call(t, srv, "PUT", "/api/v1/pbx/routes/inbound", acme, `{"did":"02471001000","target_type":"ringgroup","target":"701"}`); rec.Code != http.StatusOK {
		t.Fatalf("route ringgroup: %d %s", rec.Code, rec.Body.String())
	}
	if rec := call(t, srv, "DELETE", "/api/v1/pbx/ring-groups/701", acme, ""); rec.Code != http.StatusConflict {
		t.Fatalf("xóa nhóm đang được DID dùng phải 409: %d", rec.Code)
	}
	// Khởi động lại: nạp từ pbx_config và đẩy lại AstDB.
	db2 := &fakeAstDB{kv: map[string]string{}}
	srv2 := NewServer(nil, WithStore(st), WithTokenManager(tm), WithAstDB(db2), WithPBXConfigStore(ps))
	if _, err := srv2.LoadTelecom(context.Background()); err != nil {
		t.Fatal(err)
	}
	if v, _ := db2.get("rg/acme/701"); v != "hunt|15|102-101" {
		t.Fatalf("sau khởi động lại rg/acme/701 = %q", v)
	}
	call(t, srv2, "DELETE", "/api/v1/pbx/routes/inbound/02471001000", acme, "")
	if rec := call(t, srv2, "DELETE", "/api/v1/pbx/ring-groups/701", acme, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("xóa nhóm: %d", rec.Code)
	}
	if _, ok := db2.get("rg/acme/701"); ok {
		t.Fatal("xóa nhóm phải xóa AstDB")
	}
}
