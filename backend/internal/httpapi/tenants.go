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
	s.mux.HandleFunc("DELETE /api/v1/tenants/{id}", s.requireAuth([]string{"admin"}, s.platformOnly(s.handleDeleteTenant)))
	s.mux.HandleFunc("POST /api/v1/integration/tenants", s.requireAuth([]string{roleIntegration}, s.platformOnly(s.handleEnsureTenant)))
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
	// DIDs/Extensions cho nhà vận hành thấy ngay doanh nghiệp CRM nào còn chờ cấp số, máy nhánh.
	type view struct {
		repository.Tenant
		SIPDomain  string `json:"sip_domain"`
		DIDs       int    `json:"dids"`
		Extensions int    `json:"extensions"`
	}
	out := []view{}
	for _, t := range s.tenants.ListTenants() {
		v := view{Tenant: t, SIPDomain: tenancy.Domain(t.ID), Extensions: len(s.store.ListExtensions(t.ID))}
		s.telecom.with(t.ID, func(c *telecomConfig) { v.DIDs = len(c.dids) })
		out = append(out, v)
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
	t := repository.Tenant{ID: req.ID, Name: strings.TrimSpace(req.Name), Source: repository.SourceManual}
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
	s.seedTenant(r.Context(), req.ID)
	writeJSON(w, http.StatusCreated, map[string]any{
		"tenant": t, "sip_domain": tenancy.Domain(req.ID), "admin_email": req.AdminEmail, "queues": defaultQueues,
	})
}

// seedTenant tạo hai queue mặc định cho tenant mới rồi sinh lại queues.conf.
func (s *Server) seedTenant(ctx context.Context, id string) {
	for _, name := range defaultQueues {
		_ = s.store.CreateQueue(domain.Queue{ID: queueID(id, name), TenantID: id, Name: name, Strategy: "leastrecent"})
	}
	if err := s.SyncQueues(ctx); err != nil {
		s.logger.Warn("sync queues failed", "tenant", id, "error", err)
	}
}

// handleEnsureTenant: CRM (API key của tenant mặc định) tự đăng ký workspace của mình
// thành tenant ngay lần kết nối đầu, nên nhà vận hành chỉ còn việc nạp số và máy nhánh.
// Gọi lại nhiều lần không sao: tenant đã có thì trả 200 và giữ nguyên.
func (s *Server) handleEnsureTenant(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	if !decode(w, r, &req) {
		return
	}
	req.ID, req.Name = strings.TrimSpace(req.ID), strings.TrimSpace(req.Name)
	if !tenancy.Valid(req.ID) || req.ID == tenancy.Default {
		writeError(w, http.StatusBadRequest, "id must be lowercase letters, digits or '-' (max 32)")
		return
	}
	if req.Name == "" {
		req.Name = req.ID
	}
	t := repository.Tenant{ID: req.ID, Name: req.Name, Source: repository.SourceCRM}
	switch err := s.tenants.CreateTenant(t); {
	case err == repository.ErrConflict:
		// Tenant tạo tay trùng mã workspace: từ nay CRM dùng nó, nên cho nhà vận hành nạp số.
		if err := s.tenants.MarkCRM(req.ID); err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"tenant": t, "created": false})
		return
	case err != nil:
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	s.seedTenant(r.Context(), req.ID)
	writeJSON(w, http.StatusCreated, map[string]any{"tenant": t, "created": true})
}

// handleDeleteTenant xoá hẳn một doanh nghiệp: số, máy nhánh, lịch sử cuộc gọi, tài khoản.
// Body phải nhắc lại đúng mã tenant ({"confirm": "<id>"}) để không xoá nhầm bằng một cú bấm.
func (s *Server) handleDeleteTenant(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var req struct {
		Confirm string `json:"confirm"`
	}
	if !decode(w, r, &req) {
		return
	}
	switch {
	case id == tenancy.Default:
		writeError(w, http.StatusBadRequest, "cannot delete the platform tenant")
		return
	case req.Confirm != id:
		writeError(w, http.StatusBadRequest, "confirm must equal the tenant id")
		return
	}
	var nums []string
	s.telecom.with(id, func(c *telecomConfig) {
		for n := range c.dids {
			nums = append(nums, n)
		}
	})
	if err := s.tenants.DeleteTenant(id); err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "tenant not found")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	s.telecom.drop(id)
	// Postgres đã xoá máy nhánh cùng tenant; kho trong bộ nhớ (dev/test) thì xoá ở đây.
	for _, e := range s.store.ListExtensions(id) {
		_ = s.store.DeleteExtension(id, e.ID)
	}
	ctx := r.Context()
	if s.astdb != nil {
		// Số của tenant thôi trỏ về tenant này, cuộc gọi tới số đó không còn vào máy nhánh cũ.
		for _, n := range nums {
			_ = s.astdb.DBDel(ctx, "did", n)
			_ = s.astdb.DBDel(ctx, "didroute", n)
		}
		_ = s.astdb.DBDel(ctx, "hotline", id)
	}
	if s.provisioner != nil {
		_ = s.provisioner.Sync(ctx, s.store.ListAllExtensions())
	}
	if err := s.SyncQueues(ctx); err != nil {
		s.logger.Warn("sync queues failed", "tenant", id, "error", err)
	}
	_ = s.syncRingGroups(ctx)
	s.logger.Info("tenant deleted", "tenant", id, "dids", len(nums))
	w.WriteHeader(http.StatusNoContent)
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
			// CRM gọi tới bằng mã này nghĩa là workspace đã trỏ vào nó: đánh dấu để dashboard cho nạp số.
			if c.Role == roleIntegration && t.Source != repository.SourceCRM {
				_ = s.tenants.MarkCRM(target)
			}
			c.TenantID = target
			return c, nil
		}
	}
	return c, errors.New("tenant not found")
}
