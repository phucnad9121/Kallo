package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

// Quản lý nhân viên: tài khoản đăng nhập (agent/supervisor) gắn với một máy nhánh. Máy nhánh
// này quyết định voice-token mà agent được cấp (xem voice_token.go).

var reEmail = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)

const minAgentPassword = 8

func (s *Server) registerAgentRoutes() {
	s.mux.HandleFunc("GET /api/v1/agents", s.requireAuth([]string{"admin", "supervisor"}, s.handleListAgents))
	s.mux.HandleFunc("POST /api/v1/agents", s.requireAuth([]string{"admin"}, s.handleCreateAgent))
	s.mux.HandleFunc("PATCH /api/v1/agents/{id}", s.requireAuth([]string{"admin"}, s.handleUpdateAgent))
	s.mux.HandleFunc("DELETE /api/v1/agents/{id}", s.requireAuth([]string{"admin"}, s.handleDeleteAgent))
}

func (s *Server) handleListAgents(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.store.ListAgents(claimsFrom(r).TenantID))
}

func (s *Server) handleCreateAgent(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	var req struct {
		Name      string `json:"name"`
		Email     string `json:"email"`
		Password  string `json:"password"`
		Role      string `json:"role"`
		Extension string `json:"extension"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	req.Name, req.Email = strings.TrimSpace(req.Name), strings.ToLower(strings.TrimSpace(req.Email))
	if req.Role == "" {
		req.Role = "agent"
	}
	switch {
	case req.Name == "":
		writeError(w, http.StatusBadRequest, "name is required")
		return
	case !reEmail.MatchString(req.Email):
		writeError(w, http.StatusBadRequest, "invalid email")
		return
	case len(req.Password) < minAgentPassword:
		writeError(w, http.StatusBadRequest, "password must be at least 8 characters")
		return
	case req.Role != "agent" && req.Role != "supervisor":
		writeError(w, http.StatusBadRequest, "role must be agent or supervisor")
		return
	case !reExtension.MatchString(req.Extension):
		writeError(w, http.StatusBadRequest, "extension must be 2-6 digits")
		return
	}
	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "hash password failed")
		return
	}
	id := randHex(8)
	u := domain.User{ID: "user-" + id, TenantID: c.TenantID, Email: req.Email, PasswordHash: hash, Role: req.Role}
	a := domain.Agent{
		ID: "agent-" + id, TenantID: c.TenantID, UserID: u.ID, Name: req.Name,
		Email: u.Email, Role: u.Role, Extension: req.Extension,
	}
	if err := s.store.CreateAgent(u, a); err != nil {
		if errors.Is(err, repository.ErrConflict) {
			writeError(w, http.StatusConflict, "email already used or extension already assigned")
			return
		}
		writeError(w, http.StatusInternalServerError, "create agent failed")
		return
	}
	writeJSON(w, http.StatusCreated, a)
}

func (s *Server) handleUpdateAgent(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	id := r.PathValue("id")
	var req struct {
		Name      string `json:"name"`
		Extension string `json:"extension"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" || !reExtension.MatchString(req.Extension) {
		writeError(w, http.StatusBadRequest, "name is required and extension must be 2-6 digits")
		return
	}
	old, ok := s.findAgent(c.TenantID, id)
	if !ok {
		writeError(w, http.StatusNotFound, "agent not found")
		return
	}
	if err := s.store.UpdateAgent(c.TenantID, id, req.Name, req.Extension); err != nil {
		if errors.Is(err, repository.ErrConflict) {
			writeError(w, http.StatusConflict, "extension already assigned to another agent")
			return
		}
		writeError(w, http.StatusInternalServerError, "update agent failed")
		return
	}
	// Đổi máy nhánh: thu hồi ngay token của máy nhánh cũ để người này không gọi bằng nó nữa.
	if old.Extension != req.Extension {
		s.revokeVoiceToken(r, c.TenantID, old.Extension)
	}
	old.Name, old.Extension = req.Name, req.Extension
	writeJSON(w, http.StatusOK, old)
}

func (s *Server) handleDeleteAgent(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	id := r.PathValue("id")
	old, ok := s.findAgent(c.TenantID, id)
	if !ok {
		writeError(w, http.StatusNotFound, "agent not found")
		return
	}
	if err := s.store.DeleteAgent(c.TenantID, id); err != nil {
		writeError(w, http.StatusInternalServerError, "delete agent failed")
		return
	}
	s.revokeVoiceToken(r, c.TenantID, old.Extension)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) findAgent(tenantID, id string) (domain.Agent, bool) {
	for _, a := range s.store.ListAgents(tenantID) {
		if a.ID == id {
			return a, true
		}
	}
	return domain.Agent{}, false
}

func (s *Server) revokeVoiceToken(r *http.Request, tenantID, ext string) {
	if s.voiceTokens == nil || s.voiceTokens.syncer == nil {
		return
	}
	if err := s.voiceTokens.revoke(r.Context(), tenantID, ext); err != nil {
		s.logger.Warn("revoke voice token failed", "extension", ext, "error", err)
	}
}
