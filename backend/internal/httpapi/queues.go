package httpapi

import (
	"regexp"
	"context"
	"encoding/json"
	"net/http"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// QueueSyncer đồng bộ thành viên hàng đợi sang Asterisk (AMI QueueAdd / QueueRemove).
type QueueSyncer interface {
	QueueAdd(ctx context.Context, queueName, extension string) error
	QueueRemove(ctx context.Context, queueName, extension string) error
}

// reQueueName: tên queue ghi vào queues.conf nên chỉ cho ký tự an toàn.
var reQueueName = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,31}$`)

func (s *Server) registerQueueRoutes() {
	s.mux.HandleFunc("GET /api/v1/queues", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleListQueues))
	s.mux.HandleFunc("POST /api/v1/queues", s.requireAuth([]string{"admin", "supervisor"}, s.handleCreateQueue))
	s.mux.HandleFunc("POST /api/v1/queues/{id}/members", s.requireAuth([]string{"admin", "supervisor"}, s.handleAddQueueMember))
	s.mux.HandleFunc("DELETE /api/v1/queues/{id}/members", s.requireAuth([]string{"admin", "supervisor"}, s.handleRemoveQueueMember))
}

func (s *Server) handleListQueues(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	writeJSON(w, http.StatusOK, s.store.ListQueues(c.TenantID))
}

func (s *Server) handleCreateQueue(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	var req struct {
		Name     string `json:"name"`
		Strategy string `json:"strategy"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || !reQueueName.MatchString(req.Name) {
		writeError(w, http.StatusBadRequest, "name must be lowercase letters, digits, '-' or '_' (max 32)")
		return
	}
	if req.Strategy == "" {
		req.Strategy = "leastrecent"
	}
	q := domain.Queue{
		ID:       queueID(c.TenantID, req.Name),
		TenantID: c.TenantID,
		Name:     req.Name,
		Strategy: req.Strategy,
	}
	if err := s.store.CreateQueue(q); err != nil {
		if err == repository.ErrConflict {
			writeError(w, http.StatusConflict, "queue already exists")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := s.SyncQueues(r.Context()); err != nil {
		s.logger.Warn("sync queues failed", "error", err)
	}
	writeJSON(w, http.StatusCreated, q)
}

func (s *Server) handleAddQueueMember(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	qID := r.PathValue("id")
	var req struct {
		Extension string `json:"extension"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Extension == "" {
		writeError(w, http.StatusBadRequest, "extension is required")
		return
	}
	q, err := s.store.GetQueue(c.TenantID, qID)
	if err != nil {
		writeError(w, http.StatusNotFound, "queue not found")
		return
	}
	if err := s.store.AddQueueMember(c.TenantID, qID, req.Extension); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if s.queueSyncer != nil {
		if err := s.queueSyncer.QueueAdd(r.Context(), tenancy.QueueName(c.TenantID, q.Name), tenancy.Endpoint(c.TenantID, req.Extension)); err != nil {
			writeError(w, http.StatusInternalServerError, "sync queue add failed: "+err.Error())
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleRemoveQueueMember(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	qID := r.PathValue("id")
	var req struct {
		Extension string `json:"extension"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Extension == "" {
		writeError(w, http.StatusBadRequest, "extension is required")
		return
	}
	q, err := s.store.GetQueue(c.TenantID, qID)
	if err != nil {
		writeError(w, http.StatusNotFound, "queue not found")
		return
	}
	if err := s.store.RemoveQueueMember(c.TenantID, qID, req.Extension); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if s.queueSyncer != nil {
		_ = s.queueSyncer.QueueRemove(r.Context(), tenancy.QueueName(c.TenantID, q.Name), tenancy.Endpoint(c.TenantID, req.Extension))
	}
	w.WriteHeader(http.StatusNoContent)
}
