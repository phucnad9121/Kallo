package httpapi

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/phucnad9121/kallo/backend/internal/contracts"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// QueuePauser đồng bộ trạng thái tạm dừng nhận cuộc gọi của agent sang Asterisk (AMI QueuePause).
type QueuePauser interface {
	QueuePause(ctx context.Context, extension string, paused bool, reason string) error
}

func (s *Server) registerAgentStatusRoutes() {
	s.mux.HandleFunc("POST /api/v1/agents/status", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleSetAgentStatus))
}

func (s *Server) handleSetAgentStatus(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	var req struct {
		Extension string `json:"extension"`
		Status    string `json:"status"` // available | break
		Reason    string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Extension == "" {
		writeError(w, http.StatusBadRequest, "extension and status are required")
		return
	}
	if req.Status != "available" && req.Status != "break" {
		writeError(w, http.StatusBadRequest, "status must be available or break")
		return
	}
	if c.Role == "agent" {
		if _, ok := s.requireOwnExtension(w, c, req.Extension); !ok {
			return
		}
	}

	paused := req.Status == "break"
	reason := req.Reason
	if paused && reason == "" {
		reason = "break"
	}

	// 1. Đồng bộ tạm dừng/mở lại queue trên Asterisk trước
	if s.queuePauser != nil {
		if err := s.queuePauser.QueuePause(r.Context(), tenancy.Endpoint(c.TenantID, req.Extension), paused, reason); err != nil {
			writeError(w, http.StatusBadGateway, "sync queue pause failed: "+err.Error())
			return
		}
	}

	if key := c.TenantID + "/" + req.Extension; paused {
		s.breaks.Store(key, true)
	} else {
		s.breaks.Delete(key)
	}

	// 2. Cập nhật presence trong Redis và đẩy sự kiện agent.status qua WebSocket
	state := contracts.AgentPresence{
		AgentId:   c.Sub,
		Extension: req.Extension,
		Status:    req.Status,
		Paused:    paused,
	}
	if s.presence != nil {
		if err := s.presence.SetStatus(r.Context(), c.TenantID, state); err != nil {
			writeError(w, http.StatusInternalServerError, "update presence failed: "+err.Error())
			return
		}
	}
	writeJSON(w, http.StatusOK, state)
}
