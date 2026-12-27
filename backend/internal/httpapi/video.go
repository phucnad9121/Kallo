package httpapi

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/phucnad9121/kallo/backend/internal/realtime"
	"github.com/phucnad9121/kallo/backend/internal/tenancy"
	"github.com/phucnad9121/kallo/backend/internal/video"
)

// Gọi video 1-1: nhân viên tạo cuộc, khách vào bằng link mời. Logic nằm trong internal/video.

// videoBreak đánh dấu máy nhánh nghỉ vì đang gọi video, khác với nhân viên tự bấm nghỉ.
const videoBreak = "video"

var reInvite = regexp.MustCompile(`^[0-9a-f]{64}$`)

// WithVideo bật gọi video; thiếu thì mọi API video trả 503.
func WithVideo(v *video.Service) Option {
	return func(s *Server) {
		s.video = v
		v.OnChange = func(c video.Call) { _ = realtime.NewEventBridge(s.hub).PublishVideoUpdated(c.TenantID, c) }
		v.Pause, v.Resume = s.pauseForVideo, s.resumeAfterVideo
	}
}

func (s *Server) registerVideoRoutes() {
	s.guestLimit = newLoginLimiter(30, time.Minute)
	staff := []string{"admin", "supervisor", "agent"}
	route := func(pattern string, h http.HandlerFunc) {
		s.mux.HandleFunc(pattern, s.requireAuth(staff, s.videoEnabled(h)))
	}
	route("GET /api/v1/video/calls", s.handleListVideoCalls)
	route("POST /api/v1/video/calls", s.handleCreateVideoCall)
	route("GET /api/v1/video/calls/{id}", s.handleGetVideoCall)
	route("POST /api/v1/video/calls/{id}/join", s.handleJoinVideoCall)
	route("POST /api/v1/video/calls/{id}/end", s.handleEndVideoCall)
	s.mux.HandleFunc("POST /api/v1/video/guest/join", s.videoEnabled(s.handleGuestJoin))
	s.mux.HandleFunc("POST /api/v1/video/webhook", s.videoEnabled(s.handleVideoWebhook))
}

func (s *Server) videoEnabled(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.video == nil {
			writeError(w, http.StatusServiceUnavailable, "video is not configured")
			return
		}
		w.Header().Set("Cache-Control", "no-store") // phản hồi có thể chứa link mời hoặc token
		next(w, r)
	}
}

func (s *Server) videoError(w http.ResponseWriter, err error) {
	for target, code := range map[error]int{
		video.ErrNotFound: http.StatusNotFound, video.ErrGone: http.StatusGone, video.ErrBusy: http.StatusTooManyRequests,
		video.ErrInOtherRoom: http.StatusConflict, video.ErrUnavailable: http.StatusServiceUnavailable,
	} {
		if errors.Is(err, target) {
			writeError(w, code, target.Error())
			return
		}
	}
	s.logger.Error("video request failed", "error", err)
	writeError(w, http.StatusInternalServerError, "video request failed")
}

func (s *Server) handleListVideoCalls(w http.ResponseWriter, r *http.Request) {
	c, q := claimsFrom(r), r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	size, _ := strconv.Atoi(q.Get("page_size"))
	page = min(max(page, 1), 1_000_000)
	if size < 1 {
		size = 20
	}
	size = min(size, 100)
	f := video.Filter{TenantID: c.TenantID, Status: q.Get("status"), Limit: size, Offset: (page - 1) * size}
	if c.Role == "agent" {
		f.Owner = c.Sub
	}
	items, total, err := s.video.Store.List(f)
	if err != nil {
		s.videoError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": total, "page": page, "page_size": size})
}

func (s *Server) handleCreateVideoCall(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	call, link, err := s.video.Create(r.Context(), c.TenantID, c.Sub)
	if err != nil {
		s.videoError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"call": call, "invite_url": link})
}

// videoCall lấy cuộc theo quyền: khác tenant, hoặc agent xem cuộc của người khác, đều như không tồn tại.
func (s *Server) videoCall(w http.ResponseWriter, r *http.Request) (video.Call, bool) {
	c := claimsFrom(r)
	call, err := s.video.Store.Get(r.PathValue("id"))
	if err == nil && (call.TenantID != c.TenantID || (c.Role == "agent" && call.CreatedBy != c.Sub)) {
		err = video.ErrNotFound
	}
	if err != nil {
		s.videoError(w, err)
		return call, false
	}
	return call, true
}

func (s *Server) handleGetVideoCall(w http.ResponseWriter, r *http.Request) {
	if call, ok := s.videoCall(w, r); ok {
		writeJSON(w, http.StatusOK, call)
	}
}

func (s *Server) handleJoinVideoCall(w http.ResponseWriter, r *http.Request) {
	call, ok := s.videoCall(w, r)
	if !ok {
		return
	}
	c := claimsFrom(r)
	if call.CreatedBy != c.Sub {
		writeError(w, http.StatusForbidden, "only the creator can join")
		return
	}
	name := "Nhân viên"
	for _, a := range s.store.ListAgents(c.TenantID) {
		if a.UserID == c.Sub && a.Name != "" {
			name = a.Name
		}
	}
	join, err := s.video.JoinAgent(r.Context(), call, name)
	if err != nil {
		s.videoError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, join)
}

func (s *Server) handleEndVideoCall(w http.ResponseWriter, r *http.Request) {
	call, ok := s.videoCall(w, r)
	if !ok {
		return
	}
	call, err := s.video.End(r.Context(), call.ID)
	if err != nil {
		s.videoError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, call)
}

func (s *Server) handleGuestJoin(w http.ResponseWriter, r *http.Request) {
	if !s.guestLimit.allow(clientIP(r)) {
		writeError(w, http.StatusTooManyRequests, "too many attempts")
		return
	}
	var req struct {
		Invite string `json:"invite"`
		Name   string `json:"name"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if n := utf8.RuneCountInString(req.Name); !reInvite.MatchString(req.Invite) || n < 1 || n > 80 {
		writeError(w, http.StatusBadRequest, "invalid invite or name")
		return
	}
	join, err := s.video.JoinGuest(r.Context(), req.Invite, req.Name)
	if err != nil {
		s.videoError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, join)
}

func (s *Server) handleVideoWebhook(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	ev, err := s.video.Rooms.ParseWebhook(r.Header.Get("Authorization"), body)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid signature")
		return
	}
	// Không dùng context của request: LiveKit ngắt kết nối sớm cũng phải xử lý trọn.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 15*time.Second)
	defer cancel()
	if err := s.video.HandleWebhook(ctx, ev); err != nil {
		s.videoError(w, err) // mã 5xx để LiveKit gửi lại
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// clientIP trả IP người dùng thật. Chỉ tin X-Forwarded-For khi kết nối tới từ mạng nội bộ (Caddy);
// Caddy ghi đè header này nên người dùng ngoài không giả được.
func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil && (ip.IsPrivate() || ip.IsLoopback()) {
		list := strings.Split(r.Header.Get("X-Forwarded-For"), ",")
		if fwd := net.ParseIP(strings.TrimSpace(list[len(list)-1])); fwd != nil {
			return fwd.String()
		}
	}
	return host
}

func (s *Server) videoQueuePause(ctx context.Context, tenantID, ext string, paused bool) error {
	if s.queuePauser == nil {
		return nil
	}
	err := s.queuePauser.QueuePause(ctx, tenancy.Endpoint(tenantID, ext), paused, videoBreak)
	if err != nil && strings.Contains(err.Error(), "Interface not found") {
		return nil // máy nhánh không thuộc queue nào
	}
	return err
}

// pauseForVideo ngừng nhận cuộc từ queue và chiến dịch; trả false nếu không có gì để hệ thống mở lại sau này.
func (s *Server) pauseForVideo(ctx context.Context, c video.Call) (bool, error) {
	ext, err := s.store.AgentExtension(c.TenantID, c.CreatedBy)
	if err != nil {
		return false, nil // tài khoản không gắn máy nhánh
	}
	key := c.TenantID + "/" + ext
	if v, onBreak := s.breaks.Load(key); onBreak {
		return v == videoBreak, nil
	}
	if err := s.videoQueuePause(ctx, c.TenantID, ext, true); err != nil {
		return false, err
	}
	s.breaks.Store(key, videoBreak)
	return true, nil
}

func (s *Server) resumeAfterVideo(ctx context.Context, c video.Call) error {
	ext, err := s.store.AgentExtension(c.TenantID, c.CreatedBy)
	if err != nil {
		return nil
	}
	key := c.TenantID + "/" + ext
	if v, onBreak := s.breaks.Load(key); onBreak && v != videoBreak {
		return nil // nhân viên tự bấm nghỉ trong lúc gọi: giữ nguyên
	}
	if err := s.videoQueuePause(ctx, c.TenantID, ext, false); err != nil {
		return err
	}
	s.breaks.Delete(key)
	return nil
}
