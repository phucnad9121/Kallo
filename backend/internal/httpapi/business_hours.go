package httpapi

import (
	"encoding/json"
	"net/http"
	"sync"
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
	if req.VoicemailBox == "" {
		req.VoicemailBox = "1900@default"
	}
	if req.Timezone == "" {
		req.Timezone = "Asia/Ho_Chi_Minh"
	}
	s.bhStore.set(c.TenantID, req)
	writeJSON(w, http.StatusOK, req)
}
