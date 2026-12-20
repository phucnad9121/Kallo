package httpapi

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// Máy nhánh cho CRM: dialplan hiện chỉ định tuyến mẫu _1XX, nên số máy phải là 1XX.
// Số tự cấp bắt đầu từ 120 để chừa 100-119 cho máy nhánh dev/nội bộ.
var reCRMExtension = regexp.MustCompile(`^1[0-9]{2}$`)

const (
	crmExtFirst       = 120
	crmExtLast        = 199
	ringTimeoutMin    = 5
	ringTimeoutMax    = 120
	ringTimeoutFamily = "kallo/ring" // AstDB: kallo/ring/<tenant>/<máy nhánh> = số giây, dialplan đọc khi Dial
)

// AstDBWriter ghi/xóa khóa AstDB (ami.Controller hiện thực).
type AstDBWriter interface {
	DBPut(ctx context.Context, family, key, val string) error
	DBDel(ctx context.Context, family, key string) error
}

// WithAstDB cho phép backend ghi cấu hình runtime (thời gian đổ chuông) vào AstDB.
func WithAstDB(db AstDBWriter) Option { return func(s *Server) { s.astdb = db } }

func (s *Server) registerIntegrationExtensionRoutes() {
	roles := []string{"admin", roleIntegration}
	s.mux.HandleFunc("GET /api/v1/integration/extensions", s.requireAuth(roles, s.handleCRMListExtensions))
	s.mux.HandleFunc("POST /api/v1/integration/extensions", s.requireAuth(roles, s.handleCRMCreateExtension))
	s.mux.HandleFunc("PATCH /api/v1/integration/extensions/{number}", s.requireAuth(roles, s.handleCRMUpdateExtension))
	s.mux.HandleFunc("DELETE /api/v1/integration/extensions/{number}", s.requireAuth(roles, s.handleCRMDeleteExtension))
	s.mux.HandleFunc("POST /api/v1/integration/extensions/{number}/voice-token", s.requireAuth(roles, s.handleCRMVoiceToken))
	s.mux.HandleFunc("POST /api/v1/integration/extensions/{number}/status", s.requireAuth(roles, s.handleCRMExtensionStatus))
}

func (s *Server) findExtension(tenantID, number string) (domain.Extension, bool) {
	for _, e := range s.store.ListExtensions(tenantID) {
		if e.Number == number {
			return e, true
		}
	}
	return domain.Extension{}, false
}

func (s *Server) extensionFrom(w http.ResponseWriter, r *http.Request) (domain.Extension, bool) {
	e, ok := s.findExtension(claimsFrom(r).TenantID, r.PathValue("number"))
	if !ok {
		writeError(w, http.StatusNotFound, "extension not found")
	}
	return e, ok
}

func ringTimeout(e domain.Extension) int {
	if e.RingTimeout <= 0 {
		return 30
	}
	return e.RingTimeout
}

// syncRingTimeout ghi thời gian đổ chuông vào AstDB để dialplan dùng ngay, không cần reload.
func (s *Server) syncRingTimeout(ctx context.Context, e domain.Extension) error {
	if s.astdb == nil {
		return nil
	}
	return s.astdb.DBPut(ctx, ringTimeoutFamily+"/"+e.TenantID, e.Number, strconv.Itoa(ringTimeout(e)))
}

// SyncRingTimeouts đẩy lại thời gian đổ chuông của mọi máy nhánh (gọi khi AMI vừa kết nối,
// vì AstDB nằm trong container Asterisk và mất khi container được tạo lại).
func (s *Server) SyncRingTimeouts(ctx context.Context) int {
	n := 0
	for _, e := range s.store.ListAllExtensions() {
		if s.syncRingTimeout(ctx, e) == nil {
			n++
		}
	}
	return n
}

// ReprovisionAll ghi lại file PJSIP sinh ra cho mọi tenant và nạp lại Asterisk.
func (s *Server) ReprovisionAll(ctx context.Context) error {
	if s.provisioner == nil {
		return nil
	}
	return s.provisioner.Sync(ctx, s.store.ListAllExtensions())
}

func (s *Server) provisionTenant(ctx context.Context, tenantID string) error {
	if s.provisioner == nil {
		return nil
	}
	return s.provisioner.Sync(ctx, s.store.ListAllExtensions())
}

func (s *Server) handleCRMListExtensions(w http.ResponseWriter, r *http.Request) {
	user := r.URL.Query().Get("external_user_id")
	items := []domain.Extension{}
	for _, e := range s.store.ListExtensions(claimsFrom(r).TenantID) {
		if user == "" || e.ExternalUserID == user {
			e.RingTimeout = ringTimeout(e)
			items = append(items, e)
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

type crmExtensionRequest struct {
	Number         *string `json:"number"`
	DisplayName    *string `json:"display_name"`
	ExternalUserID *string `json:"external_user_id"`
	RingTimeout    *int    `json:"ring_timeout"`
}

func (req crmExtensionRequest) validate() string {
	if req.Number != nil && !reCRMExtension.MatchString(*req.Number) {
		return "number must match 1XX (100-199)"
	}
	if req.RingTimeout != nil && (*req.RingTimeout < ringTimeoutMin || *req.RingTimeout > ringTimeoutMax) {
		return "ring_timeout must be between 5 and 120 seconds"
	}
	return ""
}

// handleCRMCreateExtension tạo máy nhánh cho một user CRM. Gọi lại với cùng external_user_id
// trả về máy nhánh đã có (200) thay vì tạo trùng, nên CRM có thể gọi khi đồng bộ người dùng.
func (s *Server) handleCRMCreateExtension(w http.ResponseWriter, r *http.Request) {
	tenant := claimsFrom(r).TenantID
	var req crmExtensionRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := req.validate(); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	if req.ExternalUserID == nil || strings.TrimSpace(*req.ExternalUserID) == "" {
		writeError(w, http.StatusBadRequest, "external_user_id is required")
		return
	}
	user := strings.TrimSpace(*req.ExternalUserID)
	existing := s.store.ListExtensions(tenant)
	for _, e := range existing {
		if e.ExternalUserID == user {
			e.RingTimeout = ringTimeout(e)
			writeJSON(w, http.StatusOK, e)
			return
		}
	}

	number := ""
	if req.Number != nil {
		number = *req.Number
	} else {
		used := map[string]bool{}
		for _, e := range existing {
			used[e.Number] = true
		}
		for n := crmExtFirst; n <= crmExtLast; n++ {
			if c := strconv.Itoa(n); !used[c] {
				number = c
				break
			}
		}
		if number == "" {
			writeError(w, http.StatusConflict, "no free extension number in 120-199")
			return
		}
	}
	ext := domain.Extension{
		ID: extensionID(tenant, number), TenantID: tenant, Number: number, Password: randHex(10), Active: true,
		DisplayName: user, ExternalUserID: user, RingTimeout: 30,
	}
	if req.DisplayName != nil && strings.TrimSpace(*req.DisplayName) != "" {
		ext.DisplayName = strings.TrimSpace(*req.DisplayName)
	}
	if req.RingTimeout != nil {
		ext.RingTimeout = *req.RingTimeout
	}
	if err := s.store.CreateExtension(ext); err != nil {
		if errors.Is(err, repository.ErrConflict) {
			writeError(w, http.StatusConflict, "extension number already in use")
			return
		}
		writeError(w, http.StatusInternalServerError, "create extension failed")
		return
	}
	if err := s.provisionTenant(r.Context(), tenant); err != nil {
		writeError(w, http.StatusBadGateway, "provisioning failed: "+err.Error())
		return
	}
	if err := s.syncRingTimeout(r.Context(), ext); err != nil {
		s.logger.Warn("sync ring timeout failed", "extension", ext.Number, "error", err)
	}
	writeJSON(w, http.StatusCreated, ext)
}

func (s *Server) handleCRMUpdateExtension(w http.ResponseWriter, r *http.Request) {
	ext, ok := s.extensionFrom(w, r)
	if !ok {
		return
	}
	var req crmExtensionRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if req.Number != nil {
		writeError(w, http.StatusBadRequest, "number cannot be changed; delete and create a new extension")
		return
	}
	if msg := req.validate(); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	renamed := false
	if req.DisplayName != nil {
		renamed = ext.DisplayName != *req.DisplayName
		ext.DisplayName = strings.TrimSpace(*req.DisplayName)
	}
	userChanged := false
	if req.ExternalUserID != nil {
		userChanged = ext.ExternalUserID != *req.ExternalUserID
		ext.ExternalUserID = strings.TrimSpace(*req.ExternalUserID)
	}
	if req.RingTimeout != nil {
		ext.RingTimeout = *req.RingTimeout
	}
	if err := s.store.UpdateExtension(ext); err != nil {
		if errors.Is(err, repository.ErrConflict) {
			writeError(w, http.StatusConflict, "external_user_id already has an extension")
			return
		}
		writeError(w, http.StatusInternalServerError, "update extension failed")
		return
	}
	if renamed { // tên hiển thị nằm trong callerid của endpoint
		if err := s.provisionTenant(r.Context(), ext.TenantID); err != nil {
			writeError(w, http.StatusBadGateway, "provisioning failed: "+err.Error())
			return
		}
	}
	if userChanged && s.voiceTokens != nil && s.voiceTokens.syncer != nil {
		// Đổi người dùng: thu hồi token của người cũ ngay.
		_ = s.voiceTokens.revoke(r.Context(), ext.TenantID, ext.Number)
	}
	if err := s.syncRingTimeout(r.Context(), ext); err != nil {
		writeError(w, http.StatusBadGateway, "sync ring timeout to asterisk failed")
		return
	}
	ext.RingTimeout = ringTimeout(ext)
	writeJSON(w, http.StatusOK, ext)
}

func (s *Server) handleCRMDeleteExtension(w http.ResponseWriter, r *http.Request) {
	ext, ok := s.extensionFrom(w, r)
	if !ok {
		return
	}
	if err := s.store.DeleteExtension(ext.TenantID, ext.ID); err != nil {
		writeError(w, http.StatusNotFound, "extension not found")
		return
	}
	if s.voiceTokens != nil && s.voiceTokens.syncer != nil {
		_ = s.voiceTokens.revoke(r.Context(), ext.TenantID, ext.Number)
	}
	if s.astdb != nil {
		_ = s.astdb.DBDel(r.Context(), ringTimeoutFamily+"/"+ext.TenantID, ext.Number)
	}
	if err := s.provisionTenant(r.Context(), ext.TenantID); err != nil {
		writeError(w, http.StatusBadGateway, "provisioning failed: "+err.Error())
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleCRMVoiceToken cấp voice-token cho đúng máy nhánh (phải thuộc tenant của khóa).
// CRM chuyển token này cho trình duyệt của user, không lộ mật khẩu SIP cố định.
func (s *Server) handleCRMVoiceToken(w http.ResponseWriter, r *http.Request) {
	if s.voiceTokens == nil || s.voiceTokens.syncer == nil {
		writeError(w, http.StatusServiceUnavailable, "voice token requires asterisk connection")
		return
	}
	ext, ok := s.extensionFrom(w, r)
	if !ok {
		return
	}
	tok, err := s.voiceTokens.issue(r.Context(), ext.TenantID, ext.Number)
	if err != nil {
		writeError(w, http.StatusBadGateway, "sync voice token to asterisk failed")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, tok)
}

// handleCRMExtensionStatus tạm dừng (break) hoặc nhận lại (available) cuộc gọi từ queue,
// cùng từ vựng với POST /agents/status của Dashboard.
func (s *Server) handleCRMExtensionStatus(w http.ResponseWriter, r *http.Request) {
	ext, ok := s.extensionFrom(w, r)
	if !ok {
		return
	}
	var req struct {
		Status string `json:"status"`
		Reason string `json:"reason"`
	}
	if err := decodeJSON(r, &req); err != nil || (req.Status != "available" && req.Status != "break") {
		writeError(w, http.StatusBadRequest, "status must be available or break")
		return
	}
	paused := req.Status == "break"
	if paused && req.Reason == "" {
		req.Reason = "break"
	}
	inQueue := true
	if s.queuePauser != nil {
		if err := s.queuePauser.QueuePause(r.Context(), tenancy.Endpoint(ext.TenantID, ext.Number), paused, req.Reason); err != nil {
			// Máy nhánh chưa thuộc queue nào: không có gì để tạm dừng, vẫn cập nhật trạng thái.
			if !strings.Contains(err.Error(), "Interface not found") {
				writeError(w, http.StatusBadGateway, "queue pause failed: "+err.Error())
				return
			}
			inQueue = false
		}
	}
	if s.presence != nil {
		state := contracts.AgentPresence{AgentId: "crm:" + ext.ExternalUserID, Extension: ext.Number, Status: req.Status, Paused: paused}
		if err := s.presence.SetStatus(r.Context(), ext.TenantID, state); err != nil {
			writeError(w, http.StatusInternalServerError, "update presence failed")
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"extension": ext.Number, "status": req.Status, "paused": paused, "in_queue": inQueue})
}
