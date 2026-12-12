package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestListCallsFilterAndPagination(t *testing.T) {
	st := repository.NewMemoryStore()
	now := time.Now().UTC()
	_, _ = st.UpsertCallLog(domain.CallLog{ID: "c1", TenantID: "t1", LinkedID: "l1", Caller: "101", Callee: "102", Disposition: "ANSWERED", EndedAt: now})
	_, _ = st.UpsertCallLog(domain.CallLog{ID: "c2", TenantID: "t1", LinkedID: "l2", Caller: "101", Callee: "103", Disposition: "NO_ANSWER", EndedAt: now.Add(time.Second)})
	_, _ = st.UpsertCallLog(domain.CallLog{ID: "c3", TenantID: "t2", LinkedID: "l3", Caller: "101", Callee: "102", Disposition: "ANSWERED", EndedAt: now})

	tm := auth.NewTokenManager("test-secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "t1", Role: "admin"}, time.Hour)
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm))

	req := httptest.NewRequest(http.MethodGet, "/api/v1/calls?caller=101&disposition=ANSWERED&page=1&page_size=10", nil)
	req.Header.Set("Authorization", "Bearer "+tok)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	var resp struct {
		Items []domain.CallLog `json:"items"`
		Total int              `json:"total"`
	}
	_ = json.NewDecoder(rec.Body).Decode(&resp)
	if resp.Total != 1 || len(resp.Items) != 1 || resp.Items[0].ID != "c1" {
		t.Fatalf("unexpected filtered calls: %+v", resp)
	}
}
