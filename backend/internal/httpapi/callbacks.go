package httpapi

import (
	"net/http"
	"sort"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// CallbackItem đại diện một cuộc gọi nhỡ/bị hủy cần gọi lại cho khách hàng.
type CallbackItem struct {
	CallID      string     `json:"call_id"`
	Caller      string     `json:"caller"`
	Callee      string     `json:"callee"`
	Disposition string     `json:"disposition"`
	MissedAt    time.Time  `json:"missed_at"`
	Status      string     `json:"status"`
	CompletedBy string     `json:"completed_by,omitempty"`
	CompletedAt *time.Time `json:"completed_at,omitempty"`
}

type callbackRecord struct {
	by string
	at time.Time
}

type callbackStore struct {
	mu   sync.RWMutex
	done map[string]callbackRecord
}

func newCallbackStore() *callbackStore {
	return &callbackStore{done: make(map[string]callbackRecord)}
}

func (c *callbackStore) markDone(tenantID, callID, userID string) callbackRecord {
	c.mu.Lock()
	defer c.mu.Unlock()
	rec := callbackRecord{by: userID, at: time.Now().UTC()}
	c.done[tenantID+":"+callID] = rec
	return rec
}

func (c *callbackStore) getDone(tenantID, callID string) (callbackRecord, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	rec, ok := c.done[tenantID+":"+callID]
	return rec, ok
}

func (s *Server) registerCallbackRoutes() {
	s.mux.HandleFunc("GET /api/v1/callbacks", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleListCallbacks))
	s.mux.HandleFunc("POST /api/v1/callbacks/{id}/complete", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleCompleteCallback))
}

func (s *Server) handleListCallbacks(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	statusFilter := r.URL.Query().Get("status")
	calls, _ := s.store.ListCallLogs(domain.CallFilter{TenantID: c.TenantID, Page: 1, PageSize: 200})

	out := make([]CallbackItem, 0)
	for _, call := range calls {
		if call.Disposition == "ANSWERED" {
			continue
		}
		item := CallbackItem{
			CallID:      call.ID,
			Caller:      call.Caller,
			Callee:      call.Callee,
			Disposition: call.Disposition,
			MissedAt:    call.EndedAt,
			Status:      "pending",
		}
		if rec, ok := s.cbStore.getDone(c.TenantID, call.ID); ok {
			item.Status = "completed"
			item.CompletedBy = rec.by
			at := rec.at
			item.CompletedAt = &at
		}
		if statusFilter != "" && item.Status != statusFilter {
			continue
		}
		out = append(out, item)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].MissedAt.After(out[j].MissedAt) })
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) handleCompleteCallback(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	callID := r.PathValue("id")
	if callID == "" {
		writeError(w, http.StatusBadRequest, "missing callback id")
		return
	}
	rec := s.cbStore.markDone(c.TenantID, callID, c.Sub)
	writeJSON(w, http.StatusOK, map[string]any{
		"call_id":      callID,
		"status":       "completed",
		"completed_by": rec.by,
		"completed_at": rec.at,
	})
}
