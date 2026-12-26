package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
)

func (s *Server) registerAISettingRoutes() {
	readers := []string{"admin", "supervisor", roleIntegration}
	writers := []string{"admin", roleIntegration}
	s.mux.HandleFunc("GET /api/v1/ai/profiles", s.requireAuth(readers, s.withAI(s.handleListProfiles)))
	s.mux.HandleFunc("PUT /api/v1/ai/profiles/{id}", s.requireAuth(writers, s.withAI(s.handleSaveProfile)))
	s.mux.HandleFunc("DELETE /api/v1/ai/profiles/{id}", s.requireAuth(writers, s.withAI(s.handleDeleteProfile)))
	s.mux.HandleFunc("GET /api/v1/ai/settings", s.requireAuth(readers, s.withAI(s.handleGetAISettings)))
	s.mux.HandleFunc("PUT /api/v1/ai/settings", s.requireAuth([]string{"admin"}, s.withAI(s.handlePutAISettings)))
}

func (s *Server) handleListProfiles(w http.ResponseWriter, r *http.Request) {
	items, err := s.ai.Store.Profiles(claimsFrom(r).TenantID)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

// handleSaveProfile tạo hoặc sửa hồ sơ; mỗi lần lưu là một phiên bản mới, kết quả cũ vẫn ghi phiên bản đã dùng.
func (s *Server) handleSaveProfile(w http.ResponseWriter, r *http.Request) {
	var p profile.Profile
	if err := decodeJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	p.ID = r.PathValue("id")
	if err := p.Validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	p, err := s.ai.Store.SaveProfile(claimsFrom(r).TenantID, p)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

func (s *Server) handleDeleteProfile(w http.ResponseWriter, r *http.Request) {
	err := s.ai.Store.DeleteProfile(claimsFrom(r).TenantID, r.PathValue("id"))
	switch {
	case errors.Is(err, store.ErrProfileNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, store.ErrProfileDefault):
		writeError(w, http.StatusConflict, err.Error())
	case err != nil:
		s.writeAIError(w, err)
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}

// aiSettingsView kèm lượng đã dùng trong tháng để so với hạn mức.
type aiSettingsView struct {
	store.Settings
	Usage      store.UsageTotal `json:"usage"`
	UsageSince time.Time        `json:"usage_since"`
}

func (s *Server) handleGetAISettings(w http.ResponseWriter, r *http.Request) {
	tenant := claimsFrom(r).TenantID
	set, err := s.ai.Store.GetSettings(tenant)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	v := aiSettingsView{Settings: set, UsageSince: store.MonthStart(time.Now().UTC())}
	if v.Usage, err = s.ai.Store.Usage(tenant, v.UsageSince); err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, v)
}

func (s *Server) handlePutAISettings(w http.ResponseWriter, r *http.Request) {
	var set store.Settings
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16))
	if err := d.Decode(&set); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if set.MonthlyBudgetUSD < 0 || set.RetentionDays < 0 || set.RetentionDays > 3650 || set.MinDurationSec < 0 || set.MinDurationSec > 3600 {
		writeError(w, http.StatusBadRequest, "a value is out of range")
		return
	}
	if err := s.ai.Store.SaveSettings(claimsFrom(r).TenantID, set); err != nil {
		s.writeAIError(w, err)
		return
	}
	s.handleGetAISettings(w, r)
}
