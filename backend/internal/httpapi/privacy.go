package httpapi

import (
	"encoding/json"
	"net/http"
	"sync"

	"github.com/phucnad9121/kallo/backend/internal/ai"
)

// PrivacySettings: quyền riêng tư dữ liệu cuộc gọi theo tenant.
type PrivacySettings struct {
	RecordingNotice bool `json:"recording_notice"` // phát thông báo ghi âm đầu cuộc gọi
	AIEnabled       bool `json:"ai_enabled"`       // cho phép gửi audio sang STT/LLM bên ngoài
	RedactPII       bool `json:"redact_pii"`       // che SĐT, CCCD, số thẻ, email trong transcript
}

func defaultPrivacy() PrivacySettings {
	return PrivacySettings{RecordingNotice: true, AIEnabled: true, RedactPII: true}
}

type privacyStore struct {
	mu    sync.RWMutex
	byTen map[string]PrivacySettings
}

func newPrivacyStore() *privacyStore { return &privacyStore{byTen: map[string]PrivacySettings{}} }

func (p *privacyStore) get(tenantID string) PrivacySettings {
	p.mu.RLock()
	defer p.mu.RUnlock()
	if v, ok := p.byTen[tenantID]; ok {
		return v
	}
	return defaultPrivacy()
}

func (p *privacyStore) set(tenantID string, v PrivacySettings) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.byTen[tenantID] = v
}

// AIPolicy cài đặt ai.PolicySource cho Worker.
func (p *privacyStore) AIPolicy(tenantID string) ai.Policy {
	v := p.get(tenantID)
	return ai.Policy{AIEnabled: v.AIEnabled, RedactPII: v.RedactPII}
}

func (s *Server) registerPrivacyRoutes() {
	s.mux.HandleFunc("GET /api/v1/pbx/privacy", s.requireAuth([]string{"admin", "supervisor"}, s.handleGetPrivacy))
	s.mux.HandleFunc("PUT /api/v1/pbx/privacy", s.requireAuth([]string{"admin"}, s.handlePutPrivacy))
}

func (s *Server) handleGetPrivacy(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.privacy.get(claimsFrom(r).TenantID))
}

func (s *Server) handlePutPrivacy(w http.ResponseWriter, r *http.Request) {
	tenant := claimsFrom(r).TenantID
	var req PrivacySettings
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	// Đồng bộ AstDB pbx/<tenant>/rec_notice để dialplan [sub-record] áp dụng ngay.
	if s.blSyncer != nil {
		v := "0"
		if req.RecordingNotice {
			v = "1"
		}
		if err := s.blSyncer.DBPut(r.Context(), "pbx/"+tenant, "rec_notice", v); err != nil {
			writeError(w, http.StatusBadGateway, "sync privacy settings to asterisk failed")
			return
		}
	}
	s.privacy.set(tenant, req)
	writeJSON(w, http.StatusOK, req)
}
