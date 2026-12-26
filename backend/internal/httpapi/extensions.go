package httpapi

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

func (s *Server) registerExtensionRoutes() {
	s.mux.HandleFunc("GET /api/v1/extensions", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleListExtensions))
	s.mux.HandleFunc("POST /api/v1/extensions", s.requireAuth([]string{"admin"}, s.handleCreateExtension))
	s.mux.HandleFunc("DELETE /api/v1/extensions/{id}", s.requireAuth([]string{"admin"}, s.handleDeleteExtension))
}

func (s *Server) handleListExtensions(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	writeJSON(w, http.StatusOK, s.store.ListExtensions(c.TenantID))
}

func (s *Server) handleCreateExtension(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	var req struct {
		Number      string `json:"number"`
		DisplayName string `json:"display_name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Number == "" {
		writeError(w, http.StatusBadRequest, "number is required")
		return
	}
	// Dialplan chỉ gọi nội bộ tới _1XX: số khác vẫn đăng ký được nhưng không ai gọi tới.
	if !reCRMExtension.MatchString(req.Number) {
		writeError(w, http.StatusBadRequest, "number must match 1XX (100-199)")
		return
	}
	ext := domain.Extension{
		ID:          extensionID(c.TenantID, req.Number),
		TenantID:    c.TenantID,
		Number:      req.Number,
		DisplayName: req.DisplayName,
		Password:    randHex(10),
		Active:      true,
	}
	if err := s.store.CreateExtension(ext); err != nil {
		if err == repository.ErrConflict {
			writeError(w, http.StatusConflict, "extension already exists")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if s.provisioner != nil {
		if err := s.provisioner.Sync(r.Context(), s.store.ListAllExtensions()); err != nil {
			writeError(w, http.StatusInternalServerError, "provisioning failed: "+err.Error())
			return
		}
	}
	writeJSON(w, http.StatusCreated, ext)
}

func (s *Server) handleDeleteExtension(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	id := r.PathValue("id")
	if err := s.store.DeleteExtension(c.TenantID, id); err != nil {
		writeError(w, http.StatusNotFound, "extension not found")
		return
	}
	if s.provisioner != nil {
		_ = s.provisioner.Sync(r.Context(), s.store.ListAllExtensions())
	}
	w.WriteHeader(http.StatusNoContent)
}

// extensionID là khóa chính duy nhất giữa các tenant (tenant mặc định giữ dạng cũ "ext-<số>").
func extensionID(tenantID, number string) string {
	if tenantID == tenancy.Default {
		return "ext-" + number
	}
	return "ext-" + tenantID + "-" + number
}

func randHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
