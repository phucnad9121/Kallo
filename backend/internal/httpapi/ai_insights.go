package httpapi

import (
	"errors"
	"net/http"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/service"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// WithAI gắn dịch vụ AI; không gắn thì các route AI trả 503.
func WithAI(svc *service.Service) Option { return func(s *Server) { s.ai = svc } }

func (s *Server) registerAIRoutes() {
	readers := []string{"admin", "supervisor", "agent", roleIntegration}
	s.mux.HandleFunc("GET /api/v1/calls/{id}/insight", s.requireAuth(readers, s.withAI(s.handleGetInsight)))
	s.mux.HandleFunc("POST /api/v1/calls/{id}/reanalyze", s.requireAuth([]string{"admin", "supervisor"}, s.withAI(s.handleReanalyzeCall)))
}

func (s *Server) withAI(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.ai == nil {
			writeError(w, http.StatusServiceUnavailable, "ai is not configured")
			return
		}
		next(w, r)
	}
}

// ownCall đọc cuộc gọi trong đường dẫn và kiểm tra nó thuộc doanh nghiệp của người gọi API.
func (s *Server) ownCall(w http.ResponseWriter, r *http.Request) (domain.CallLog, bool) {
	call, err := s.store.GetCallLog(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusNotFound, "call not found")
		return call, false
	}
	if call.TenantID != claimsFrom(r).TenantID {
		writeError(w, http.StatusForbidden, "forbidden")
		return call, false
	}
	return call, true
}

// writeAIError đổi lỗi của Kallo AI thành mã HTTP; lỗi nội bộ chỉ ghi log, không trả chi tiết.
func (s *Server) writeAIError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "analysis not found")
	case errors.Is(err, store.ErrBusy):
		writeError(w, http.StatusConflict, "analysis is running")
	case errors.Is(err, service.ErrInvalid):
		writeError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, service.ErrDisabled):
		writeError(w, http.StatusForbidden, "ai analysis is turned off in the privacy settings")
	case errors.Is(err, service.ErrNoAudio):
		writeError(w, http.StatusBadRequest, "call has no recording")
	default:
		s.logger.Error("ai request failed", "error", err)
		writeError(w, http.StatusInternalServerError, "ai request failed")
	}
}

// writeAnalysis trả kết quả. ?reveal=true hiện đầy đủ số cá nhân, chỉ cho quản lý và khóa API, có ghi log.
func (s *Server) writeAnalysis(w http.ResponseWriter, r *http.Request, status int, a model.Analysis) {
	c := claimsFrom(r)
	reveal := r.URL.Query().Get("reveal") == "true"
	if reveal {
		if !auth.HasRole(c.Role, "admin", "supervisor", roleIntegration) {
			writeError(w, http.StatusForbidden, "your role cannot reveal personal numbers")
			return
		}
		s.logger.Info("personal numbers revealed", "tenant_id", c.TenantID, "user", c.Sub, "analysis_id", a.ID)
	}
	res, err := s.ai.Result(a, reveal)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, status, res)
}

func (s *Server) handleGetInsight(w http.ResponseWriter, r *http.Request) {
	call, ok := s.ownCall(w, r)
	if !ok {
		return
	}
	a, err := s.ai.Store.GetByCall(call.TenantID, call.ID)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	s.writeAnalysis(w, r, http.StatusOK, a)
}

func (s *Server) handleReanalyzeCall(w http.ResponseWriter, r *http.Request) {
	call, ok := s.ownCall(w, r)
	if !ok {
		return
	}
	a, err := s.ai.AnalyzeCall(call, r.URL.Query().Get("profile"))
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"call_id": call.ID, "analysis_id": a.ID, "status": a.Status})
}
