package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
)

// SpyController khởi tạo phiên ChanSpy (nghe lén / nhắc bài) trên Asterisk.
type SpyController interface {
	ChanSpy(ctx context.Context, tenantID, supervisorExt, targetExt, mode string) error
}

func WithSpyController(sc SpyController) Option {
	return func(s *Server) { s.spyCtrl = sc }
}

func (s *Server) registerChanSpyRoutes() {
	s.mux.HandleFunc("POST /api/v1/calls/chanspy", s.requireAuth([]string{"admin", "supervisor"}, s.handleChanSpy))
}

func (s *Server) handleChanSpy(w http.ResponseWriter, r *http.Request) {
	var req struct {
		SupervisorExt string `json:"supervisor_ext"`
		TargetExt     string `json:"target_ext"`
		Mode          string `json:"mode"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	sup := strings.TrimSpace(req.SupervisorExt)
	target := strings.TrimSpace(req.TargetExt)
	mode := strings.TrimSpace(strings.ToLower(req.Mode))
	if mode == "" {
		mode = "listen"
	}
	// Số máy được ghép vào Exten và tên kênh của Originate: chỉ nhận chữ số.
	if !reExtNumber.MatchString(sup) || !reExtNumber.MatchString(target) {
		writeError(w, http.StatusBadRequest, "supervisor_ext and target_ext must be extension numbers")
		return
	}
	if mode != "listen" && mode != "whisper" {
		writeError(w, http.StatusBadRequest, "mode must be listen or whisper")
		return
	}
	if s.spyCtrl != nil {
		if err := s.spyCtrl.ChanSpy(r.Context(), claimsFrom(r).TenantID, sup, target, mode); err != nil {
			writeError(w, http.StatusBadGateway, err.Error())
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"status":         "initiated",
		"supervisor_ext": sup,
		"target_ext":     target,
		"mode":           mode,
	})
}
