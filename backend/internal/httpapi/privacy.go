package httpapi

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/phucnad9121/kallo/backend/internal/ai"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

// PrivacySettings: quyền riêng tư dữ liệu cuộc gọi theo tenant.
type PrivacySettings = domain.PrivacySettings

// privacyPolicy đọc thẳng kho lưu trữ mỗi lần hỏi, để thay đổi có hiệu lực ngay ở mọi tiến trình.
type privacyPolicy struct{ store repository.PrivacyStore }

// AIPolicy cài đặt ai.PolicySource. Đọc cài đặt lỗi thì coi như tenant đã tắt AI: thà bỏ lỡ một lần
// phân tích còn hơn gửi dữ liệu ra ngoài khi không được phép.
func (p privacyPolicy) AIPolicy(tenantID string) ai.Policy {
	v, err := p.store.GetPrivacy(tenantID)
	if err != nil {
		return ai.Policy{AIEnabled: false, RedactPII: true}
	}
	return ai.Policy{AIEnabled: v.AIEnabled, RedactPII: v.RedactPII}
}

// WithPrivacyStore gắn kho lưu bền vững cài đặt quyền riêng tư (mặc định chỉ giữ trong bộ nhớ).
func WithPrivacyStore(st repository.PrivacyStore) Option {
	return func(s *Server) {
		if st != nil {
			s.privacy = st
		}
	}
}

func (s *Server) registerPrivacyRoutes() {
	s.mux.HandleFunc("GET /api/v1/pbx/privacy", s.requireAuth([]string{"admin", "supervisor"}, s.handleGetPrivacy))
	s.mux.HandleFunc("PUT /api/v1/pbx/privacy", s.requireAuth([]string{"admin"}, s.handlePutPrivacy))
}

func (s *Server) handleGetPrivacy(w http.ResponseWriter, r *http.Request) {
	v, err := s.privacy.GetPrivacy(claimsFrom(r).TenantID)
	if err != nil {
		s.logger.Error("read privacy settings failed", "error", err)
		writeError(w, http.StatusServiceUnavailable, "read privacy settings failed")
		return
	}
	writeJSON(w, http.StatusOK, v)
}

func (s *Server) handlePutPrivacy(w http.ResponseWriter, r *http.Request) {
	tenant := claimsFrom(r).TenantID
	var req PrivacySettings
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if err := s.privacy.SavePrivacy(tenant, req); err != nil {
		s.logger.Error("save privacy settings failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save privacy settings failed")
		return
	}
	// Tắt AI đã có hiệu lực kể cả khi Asterisk đang mất kết nối; SyncPrivacy đẩy lại khi AMI nối lại.
	if err := s.syncRecordingNotice(r.Context(), tenant, req); err != nil {
		s.logger.Warn("sync recording notice to asterisk failed", "error", err)
	}
	writeJSON(w, http.StatusOK, req)
}

// syncRecordingNotice ghi AstDB pbx/<tenant>/rec_notice để dialplan [sub-record] áp dụng ngay.
func (s *Server) syncRecordingNotice(ctx context.Context, tenant string, v PrivacySettings) error {
	if s.blSyncer == nil {
		return nil
	}
	val := "0"
	if v.RecordingNotice {
		val = "1"
	}
	return s.blSyncer.DBPut(ctx, "pbx/"+tenant, "rec_notice", val)
}

// SyncPrivacy đẩy lại cài đặt thông báo ghi âm của mọi tenant, vì AstDB mất khi container Asterisk được tạo lại.
func (s *Server) SyncPrivacy(ctx context.Context) error {
	all, err := s.privacy.ListPrivacy()
	if err != nil {
		return err
	}
	for tenant, v := range all {
		if err := s.syncRecordingNotice(ctx, tenant, v); err != nil {
			return err
		}
	}
	return nil
}
