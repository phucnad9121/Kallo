package httpapi

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sync"
)

// Định dạng Asterisk GotoIfTime hiểu được: giờ "HH:MM", ngày "mon-fri" hoặc "mon&wed&fri".
var (
	reHHMM = regexp.MustCompile(`^([01][0-9]|2[0-3]):[0-5][0-9]$`)
	reDays = regexp.MustCompile(`^(mon|tue|wed|thu|fri|sat|sun)([-&](mon|tue|wed|thu|fri|sat|sun))*$`)
)

// BusinessHours cấu hình khung giờ làm việc và hộp thư thoại ngoài giờ theo tenant.
type BusinessHours struct {
	Enabled       bool   `json:"enabled"`
	Days          string `json:"days"`
	StartTime     string `json:"start_time"`
	EndTime       string `json:"end_time"`
	Timezone      string `json:"timezone"`
	VoicemailBox  string `json:"voicemail_box"`
	AfterHoursMsg string `json:"after_hours_msg"`
}

type businessHoursStore struct {
	mu    sync.RWMutex
	byTen map[string]BusinessHours
}

func newBusinessHoursStore() *businessHoursStore {
	return &businessHoursStore{byTen: make(map[string]BusinessHours)}
}

func defaultBusinessHours() BusinessHours {
	return BusinessHours{
		Enabled:       true,
		Days:          "mon-fri",
		StartTime:     "08:00",
		EndTime:       "18:00",
		Timezone:      "Asia/Ho_Chi_Minh",
		VoicemailBox:  "1900@default",
		AfterHoursMsg: "Hiện ngoài giờ làm việc, vui lòng để lại lời nhắn sau tiếng bíp.",
	}
}

func (b *businessHoursStore) get(tenantID string) BusinessHours {
	b.mu.RLock()
	defer b.mu.RUnlock()
	if v, ok := b.byTen[tenantID]; ok {
		return v
	}
	return defaultBusinessHours()
}

func (b *businessHoursStore) set(tenantID string, bh BusinessHours) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.byTen[tenantID] = bh
}

func (s *Server) registerBusinessHoursRoutes() {
	s.mux.HandleFunc("GET /api/v1/pbx/business-hours", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleGetBusinessHours))
	s.mux.HandleFunc("PUT /api/v1/pbx/business-hours", s.requireAuth([]string{"admin"}, s.handlePutBusinessHours))
}

func (s *Server) handleGetBusinessHours(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	writeJSON(w, http.StatusOK, s.bhStore.get(c.TenantID))
}

func (s *Server) handlePutBusinessHours(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	var req BusinessHours
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if req.Days == "" || req.StartTime == "" || req.EndTime == "" {
		writeError(w, http.StatusBadRequest, "days, start_time, end_time are required")
		return
	}
	if !reHHMM.MatchString(req.StartTime) || !reHHMM.MatchString(req.EndTime) || !reDays.MatchString(req.Days) {
		writeError(w, http.StatusBadRequest, "start_time/end_time must be HH:MM, days like mon-fri or mon&wed")
		return
	}
	if req.VoicemailBox == "" {
		req.VoicemailBox = "1900@default"
	}
	if req.Timezone == "" {
		req.Timezone = "Asia/Ho_Chi_Minh"
	}
	s.bhStore.set(c.TenantID, req)
	// Đồng bộ sang AstDB family "pbx/<tenant>" để dialplan [sub-business-hours] áp dụng ngay.
	if s.blSyncer != nil {
		enabled := "0"
		if req.Enabled {
			enabled = "1"
		}
		for k, v := range map[string]string{
			"bh_times":   req.StartTime + "-" + req.EndTime,
			"bh_days":    req.Days,
			"bh_enabled": enabled,
		} {
			if err := s.blSyncer.DBPut(r.Context(), "pbx/"+claimsFrom(r).TenantID, k, v); err != nil {
				writeError(w, http.StatusBadGateway, "sync business hours to asterisk failed")
				return
			}
		}
	}
	writeJSON(w, http.StatusOK, req)
}
