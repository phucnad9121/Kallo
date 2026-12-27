package httpapi

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

// Token cho widget <kallo-insight>: chỉ mở đúng một phân tích trong thời gian ngắn. Ký bằng khóa riêng nên
// không dùng được cho bất kỳ API nào khác hay WebSocket.
const (
	widgetTokenPrefix = "kallo_wt_"
	roleWidget        = "widget"        // chỉ xem
	roleWidgetEditor  = "widget_editor" // xem, sửa và xác nhận
	widgetTokenMaxTTL = 8 * time.Hour
)

type widgetCtxKey struct{}

// requireAnalysisAuth nhận người dùng có vai trò trong roles, hoặc token widget đúng phân tích trong đường dẫn.
func (s *Server) requireAnalysisAuth(roles, widgetRoles []string, next http.HandlerFunc) http.HandlerFunc {
	normal := s.requireAuth(roles, next)
	return func(w http.ResponseWriter, r *http.Request) {
		raw, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer "+widgetTokenPrefix)
		if !ok {
			normal(w, r)
			return
		}
		c, err := s.widgetTokens.Verify(raw)
		if err != nil {
			writeError(w, http.StatusUnauthorized, err.Error())
			return
		}
		id, user, _ := strings.Cut(c.Sub, "|")
		if id != r.PathValue("id") || !auth.HasRole(c.Role, widgetRoles...) {
			writeError(w, http.StatusForbidden, "forbidden")
			return
		}
		c.Sub = "widget:" + user
		next(w, r.WithContext(context.WithValue(r.Context(), claimsKey, c)))
	}
}

// handleCreateWidgetToken: máy chủ của web tích hợp gọi bằng khóa API rồi đưa token cho trình duyệt.
func (s *Server) handleCreateWidgetToken(w http.ResponseWriter, r *http.Request) {
	var req struct {
		CanEdit bool   `json:"can_edit"`
		User    string `json:"user"` // ai đang xem, ghi vào phần đã sửa
		TTLSec  int    `json:"ttl_sec"`
	}
	if r.ContentLength != 0 {
		if err := decodeJSON(r, &req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid json")
			return
		}
	}
	c := claimsFrom(r)
	a, err := s.ai.Store.Get(c.TenantID, r.PathValue("id"))
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	ttl := time.Duration(req.TTLSec) * time.Second
	if ttl <= 0 {
		ttl = time.Hour
	}
	ttl = min(ttl, widgetTokenMaxTTL)
	role := roleWidget
	if req.CanEdit {
		role = roleWidgetEditor
	}
	if len(req.User) > 100 {
		req.User = req.User[:100]
	}
	expires := time.Now().UTC().Add(ttl).Truncate(time.Second)
	tok, err := s.widgetTokens.Sign(auth.Claims{Sub: a.ID + "|" + req.User, TenantID: c.TenantID, Role: role}, ttl)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "sign token failed")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"token": widgetTokenPrefix + tok, "analysis_id": a.ID, "can_edit": req.CanEdit, "expires_at": expires})
}
