package httpapi

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/provisioning"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// Quản trị tenant chỉ dành cho admin của tenant mặc định (nhà vận hành tổng đài).

// WithTenants gắn kho tenant và bộ sinh queues.conf theo tenant.
func WithTenants(ts repository.TenantStore, qp *provisioning.QueueProvisioner) Option {
	return func(s *Server) { s.tenants, s.queueProv = ts, qp }
}

func (s *Server) registerTenantRoutes() {
	s.mux.HandleFunc("GET /api/v1/tenants", s.requireAuth([]string{"admin"}, s.platformOnly(s.handleListTenants)))
	s.mux.HandleFunc("POST /api/v1/tenants", s.requireAuth([]string{"admin"}, s.platformOnly(s.handleCreateTenant)))
}

func (s *Server) platformOnly(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if claimsFrom(r).TenantID != tenancy.Default {
			writeError(w, http.StatusForbidden, "platform admin only")
			return
		}
		next(w, r)
	}
}

func (s *Server) handleListTenants(w http.ResponseWriter, r *http.Request) {
	type view struct {
		repository.Tenant
		SIPDomain string `json:"sip_domain"`
	}
	out := []view{}
	for _, t := range s.tenants.ListTenants() {
		out = append(out, view{t, tenancy.Domain(t.ID)})
	}
	writeJSON(w, http.StatusOK, out)
}

// defaultQueues: mỗi tenant mới có sẵn hai queue như tenant mặc định (IVR phím 1 vào sales).
var defaultQueues = []string{"sales", "support"}

func (s *Server) handleCreateTenant(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID            string `json:"id"`
		Name          string `json:"name"`
		AdminEmail    string `json:"admin_email"`
		AdminPassword string `json:"admin_password"`
	}
	if !decode(w, r, &req) {
		return
	}
	req.ID = strings.TrimSpace(req.ID)
	switch {
	case !tenancy.Valid(req.ID) || req.ID == tenancy.Default:
		writeError(w, http.StatusBadRequest, "id must be lowercase letters, digits or '-' (max 32)")
		return
	case strings.TrimSpace(req.Name) == "":
		writeError(w, http.StatusBadRequest, "name is required")
		return
	case !strings.Contains(req.AdminEmail, "@") || len(req.AdminPassword) < 10:
		writeError(w, http.StatusBadRequest, "admin_email and admin_password (>= 10 chars) are required")
		return
	}
	hash, err := auth.HashPassword(req.AdminPassword)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	t := repository.Tenant{ID: req.ID, Name: strings.TrimSpace(req.Name)}
	if err := s.tenants.CreateTenant(t); err != nil {
		if err == repository.ErrConflict {
			writeError(w, http.StatusConflict, "tenant already exists")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := s.store.SaveUser(domain.User{ID: "u-" + req.ID + "-admin", TenantID: req.ID, Email: req.AdminEmail, PasswordHash: hash, Role: "admin"}); err != nil {
		writeError(w, http.StatusInternalServerError, "create admin failed: "+err.Error())
		return
	}
	for _, name := range defaultQueues {
		_ = s.store.CreateQueue(domain.Queue{ID: queueID(req.ID, name), TenantID: req.ID, Name: name, Strategy: "leastrecent"})
	}
	if err := s.SyncQueues(r.Context()); err != nil {
		s.logger.Warn("sync queues failed", "tenant", req.ID, "error", err)
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"tenant": t, "sip_domain": tenancy.Domain(req.ID), "admin_email": req.AdminEmail, "queues": defaultQueues,
	})
}

// queueID: khóa chính bảng queues là toàn cục nên tenant khác default thêm tiền tố.
func queueID(tenantID, name string) string {
	if tenantID == tenancy.Default || tenantID == "" {
		return "q-" + name
	}
	return "q-" + tenantID + "-" + name
}

// SyncQueues sinh lại queues.conf phụ cho mọi tenant và nạp lại app_queue.
func (s *Server) SyncQueues(ctx context.Context) error {
	if s.queueProv == nil || s.tenants == nil {
		return nil
	}
	var all []domain.Queue
	for _, t := range s.tenants.ListTenants() {
		all = append(all, s.store.ListQueues(t.ID)...)
	}
	return s.queueProv.Sync(ctx, all)
}

// actAsTenantHeader: nhà vận hành (tenant mặc định) thao tác thay một tenant khách hàng.
// CRM giữ một API key của tenant mặc định rồi gửi header này cho từng workspace, nên khách
// hàng không phải tự kết nối; dashboard của nhà vận hành cũng dùng nó để nạp số, máy nhánh.
const actAsTenantHeader = "X-Kallo-Tenant"

func (s *Server) actAsTenant(c auth.Claims, target string) (auth.Claims, error) {
	if target == c.TenantID {
		return c, nil
	}
	if c.TenantID != tenancy.Default || (c.Role != "admin" && c.Role != roleIntegration) {
		return c, errors.New("only platform admin or platform api key may act as another tenant")
	}
	for _, t := range s.tenants.ListTenants() {
		if t.ID == target {
			c.TenantID = target
			return c, nil
		}
	}
	return c, errors.New("tenant not found")
}
