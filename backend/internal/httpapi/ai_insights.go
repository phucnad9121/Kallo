package httpapi

import (
	"errors"
	"net/http"

	"github.com/phucnad9121/kallo/backend/internal/ai"
)

func (s *Server) registerAIRoutes() {
	s.mux.HandleFunc("GET /api/v1/calls/{id}/insight", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleGetInsight))
	s.mux.HandleFunc("POST /api/v1/calls/{id}/reanalyze", s.requireAuth([]string{"admin", "supervisor"}, s.handleReanalyzeCall))
}

func (s *Server) handleGetInsight(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	id := r.PathValue("id")
	call, err := s.store.GetCallLog(id)
	if err != nil {
		writeError(w, http.StatusNotFound, "call not found")
		return
	}
	if call.TenantID != c.TenantID {
		writeError(w, http.StatusForbidden, "forbidden")
		return
	}
	if s.insights == nil {
		writeError(w, http.StatusNotFound, "insight not available")
		return
	}
	ins, err := s.insights.Get(id)
	if err != nil {
		writeError(w, http.StatusNotFound, "insight not found")
		return
	}
	writeJSON(w, http.StatusOK, ins)
}

func (s *Server) handleReanalyzeCall(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	id := r.PathValue("id")
	call, err := s.store.GetCallLog(id)
	if err != nil {
		writeError(w, http.StatusNotFound, "call not found")
		return
	}
	if call.TenantID != c.TenantID {
		writeError(w, http.StatusForbidden, "forbidden")
		return
	}
	if call.RecordingPath == "" {
		writeError(w, http.StatusBadRequest, "call has no recording")
		return
	}
	if s.aiWorker == nil {
		writeError(w, http.StatusServiceUnavailable, "ai worker not configured")
		return
	}
	if err := s.aiWorker.Enqueue(ai.AnalyzeTask{
		CallID:        call.ID,
		TenantID:      call.TenantID,
		RecordingPath: call.RecordingPath,
	}); err != nil {
		if errors.Is(err, ai.ErrAIDisabled) {
			writeError(w, http.StatusForbidden, "ai analysis disabled by privacy settings")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"call_id": call.ID, "status": "pending"})
}
