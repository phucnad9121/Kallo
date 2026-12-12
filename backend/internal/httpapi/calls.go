package httpapi

import (
	"net/http"
	"strconv"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

func (s *Server) registerCallRoutes() {
	s.mux.HandleFunc("GET /api/v1/calls", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleListCalls))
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
	items, total := s.store.ListCallLogs(domain.CallFilter{
		TenantID:    c.TenantID,
		Caller:      q.Get("caller"),
		Callee:      q.Get("callee"),
		Disposition: q.Get("disposition"),
		AgentID:     q.Get("agent_id"),
		Page:        page,
		PageSize:    pageSize,
	})
	writeJSON(w, http.StatusOK, map[string]any{
		"items":     items,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
	})
}
