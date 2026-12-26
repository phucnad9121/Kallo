package httpapi

import (
	"net/http"
	"sort"
	"strings"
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

// hasCallerNumber: Asterisk ghi "<unknown>" hoặc "anonymous" khi máy gọi giấu số.
func hasCallerNumber(n string) bool {
	switch strings.ToLower(n) {
	case "", "<unknown>", "unknown", "anonymous":
		return false
	}
	return true
}

func (s *Server) registerCallbackRoutes() {
	s.mux.HandleFunc("GET /api/v1/callbacks", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleListCallbacks))
	s.mux.HandleFunc("POST /api/v1/callbacks/{id}/complete", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleCompleteCallback))
}

func (s *Server) handleListCallbacks(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	statusFilter := r.URL.Query().Get("status")
	calls, _ := s.store.ListCallLogs(domain.CallFilter{TenantID: c.TenantID, Page: 1, PageSize: 200})

	ids := make([]string, 0, len(calls))
	for _, call := range calls {
		ids = append(ids, call.ID)
	}
	done, err := s.customers.ListCallbackDone(c.TenantID, ids)
	if err != nil {
		s.customerError(w, err)
		return
	}

	out := make([]CallbackItem, 0)
	for _, call := range calls {
		if call.Disposition == "ANSWERED" || !hasCallerNumber(call.Caller) {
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
		if rec, ok := done[call.ID]; ok {
			item.Status = "completed"
			item.CompletedBy = rec.By
			at := rec.At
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
	rec := domain.CallbackDone{By: c.Sub, At: time.Now().UTC()}
	if err := s.customers.SaveCallbackDone(c.TenantID, callID, rec); err != nil {
		s.customerError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"call_id":      callID,
		"status":       "completed",
		"completed_by": rec.By,
		"completed_at": rec.At,
	})
}
