package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/campaign"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestCampaignAPI(t *testing.T) {
	store, camps := repository.NewMemoryStore(), campaign.NewMemoryStore()
	_ = store.CreateExtension(domain.Extension{ID: "e1", TenantID: "t1", Number: "101", Active: true})
	store.SetAgentExtension("t1", "u-101", "101")
	store.SetAgentExtension("t1", "u-102", "102")
	tm := auth.NewTokenManager("test-secret")
	srv := NewServer(nil, WithStore(store), WithTokenManager(tm), WithCampaigns(camps))
	call := func(tenant, user, role, method, path, body string, out any) int {
		t.Helper()
		tok, _ := tm.Sign(auth.Claims{Sub: user, TenantID: tenant, Role: role}, time.Hour)
		req := httptest.NewRequest(method, "/api/v1"+path, strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+tok)
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, req)
		if out != nil {
			if err := json.Unmarshal(w.Body.Bytes(), out); err != nil {
				t.Fatalf("%s %s: %v %s", method, path, err, w.Body)
			}
		}
		return w.Code
	}
	want := func(what string, got, code int) {
		t.Helper()
		if got != code {
			t.Fatalf("%s: code=%d want %d", what, got, code)
		}
	}

	want("agent cannot create", call("t1", "u-101", "agent", "POST", "/campaigns", `{}`, nil), http.StatusForbidden)
	want("unknown agent", call("t1", "adm", "admin", "POST", "/campaigns", `{"name":"A","agents":["109"]}`, nil), http.StatusBadRequest)
	want("bad hours", call("t1", "adm", "admin", "POST", "/campaigns", `{"name":"A","agents":["101"],"start_time":"18:00","end_time":"08:00"}`, nil), http.StatusBadRequest)
	var c campaignView
	// status/tenant_id gửi lên phải bị bỏ qua.
	want("create", call("t1", "adm", "admin", "POST", "/campaigns", `{"name":"A","agents":["101","101"],"status":"running","tenant_id":"t2"}`, &c), http.StatusCreated)
	if c.Status != campaign.Paused || c.TenantID != "t1" || len(c.Agents) != 1 || c.MaxAttempts != 3 {
		t.Fatalf("created=%+v", c)
	}
	base := "/campaigns/" + c.ID
	want("run empty", call("t1", "adm", "admin", "POST", base+"/status", `{"status":"running"}`, nil), http.StatusConflict)
	var imp struct {
		Added, Duplicates int
		Invalid           []string
	}
	want("import", call("t1", "adm", "admin", "POST", base+"/contacts",
		`{"contacts":[{"phone":"+84901234567","name":"An"},{"phone":"0901234567"},{"phone":"xyz"}]}`, &imp), http.StatusOK)
	if imp.Added != 1 || imp.Duplicates != 1 || len(imp.Invalid) != 1 {
		t.Fatalf("import=%+v", imp)
	}
	want("other tenant", call("t2", "adm2", "admin", "GET", base+"/contacts", "", nil), http.StatusNotFound)
	want("run", call("t1", "adm", "admin", "POST", base+"/status", `{"status":"running"}`, &c), http.StatusOK)
	want("delete running", call("t1", "adm", "admin", "DELETE", base, "", nil), http.StatusConflict)

	k, err := camps.Claim(c.ID, "101", "kc-1", time.Now().UTC())
	if err != nil {
		t.Fatal(err)
	}
	path := "/campaign-contacts/" + k.ID + "/outcome"
	want("outcome during call", call("t1", "u-101", "agent", "POST", path, `{"outcome":"success"}`, nil), http.StatusConflict)
	k.Status = campaign.Answered
	_, _ = camps.UpdateContact(k, campaign.Ringing)
	var mine []campaign.Contact
	call("t1", "u-101", "agent", "GET", "/campaign-contacts/mine", "", &mine)
	if len(mine) != 1 {
		t.Fatalf("mine=%+v", mine)
	}
	call("t1", "u-102", "agent", "GET", "/campaign-contacts/mine?extension=101", "", &mine)
	if len(mine) != 0 {
		t.Fatal("agent must not read another extension")
	}
	want("other agent", call("t1", "u-102", "agent", "POST", path, `{"outcome":"success"}`, nil), http.StatusForbidden)
	want("callback in past", call("t1", "u-101", "agent", "POST", path, `{"outcome":"callback","callback_at":"2020-01-01T00:00:00Z"}`, nil), http.StatusBadRequest)
	_ = camps.SetStatus("t1", c.ID, campaign.Completed)
	at := time.Now().Add(2 * time.Hour).UTC().Format(time.RFC3339)
	want("callback", call("t1", "u-101", "agent", "POST", path, `{"outcome":"callback","callback_at":"`+at+`"}`, &k), http.StatusOK)
	if got, _ := camps.GetCampaign("t1", c.ID); k.Status != campaign.Callback || k.PreferAgent != "101" || got.Status != campaign.Running {
		t.Fatalf("callback=%+v campaign=%s", k, got.Status)
	}
	want("pause", call("t1", "adm", "admin", "POST", base+"/status", `{"status":"paused"}`, nil), http.StatusOK)
	want("delete", call("t1", "adm", "admin", "DELETE", base, "", nil), http.StatusNoContent)
}
