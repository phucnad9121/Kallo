package httpapi

import (
	"net/http"
	"strconv"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

func (s *Server) registerCallRoutes() {
	s.mux.HandleFunc("GET /api/v1/calls", s.requireAuth([]string{"admin", "supervisor", "agent", roleIntegration}, s.handleListCalls))
	s.mux.HandleFunc("GET /api/v1/calls/lookup", s.requireAuth([]string{"admin", "supervisor", "agent", roleIntegration}, s.handleCallByLinkedID))
	s.mux.HandleFunc("GET /api/v1/calls/{id}/recording", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleGetRecording))
}

func (s *Server) handleListCalls(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	if page < 1 {
		page = 1
	}
	pageSize, _ := strconv.Atoi(q.Get("page_size"))
	if pageSize < 1 {
		pageSize = 20
	}
	// since/until (RFC3339) lọc theo ended_at, để CRM đối soát cuộc gọi bị lỡ webhook.
	var since, until time.Time
	for key, dst := range map[string]*time.Time{"since": &since, "until": &until} {
		if v := q.Get(key); v != "" {
			t, err := time.Parse(time.RFC3339, v)
			if err != nil {
				writeError(w, http.StatusBadRequest, key+" must be RFC3339, e.g. 2026-12-20T08:00:00+07:00")
				return
			}
			*dst = t
		}
	}
	if pageSize > 200 {
		pageSize = 200
	}
	logs, total := s.store.ListCallLogs(domain.CallFilter{
		TenantID:    c.TenantID,
		Caller:      q.Get("caller"),
		Callee:      q.Get("callee"),
		Disposition: q.Get("disposition"),
		AgentID:     q.Get("agent_id"),
		Since:       since,
		Until:       until,
		Page:        page,
		PageSize:    pageSize,
	})
	items := make([]CallView, 0, len(logs))
	for _, l := range logs {
		items = append(items, s.CallView(l))
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items":     items,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
	})
}
