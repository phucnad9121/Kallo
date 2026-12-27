package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/repository"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// Voice-token: mật khẩu SIP tạm thời cho trình duyệt, thay vì mật khẩu cố định của máy nhánh.
// Backend ghi đối tượng auth "tok-<máy nhánh>" vào AstDB family "kallo/auth"; Asterisk đọc qua
// sorcery (infra/asterisk/conf/sorcery.conf) nên cấp/thu hồi có hiệu lực ngay, không cần reload.
// Xóa key = thu hồi: Asterisk rơi về bản dự phòng trong file cấu hình (mật khẩu không ai biết).

const voiceTokenFamily = "kallo/auth"

var reExtension = regexp.MustCompile(`^[0-9]{2,6}$`)

// VoiceTokenSyncer ghi/xóa token trong AstDB (ami.Controller hiện thực).
type VoiceTokenSyncer interface {
	DBPut(ctx context.Context, family, key, val string) error
	DBDel(ctx context.Context, family, key string) error
}

// VoiceToken là thông tin đăng ký SIP trả cho trình duyệt.
type VoiceToken struct {
	Server    string `json:"server"`
	Extension string `json:"extension"`
	// Domain là domain SIP của tenant: trình duyệt đăng ký sip:<extension>@<domain>.
	Domain    string    `json:"domain"`
	Password  string    `json:"password"`
	ExpiresAt time.Time `json:"expires_at"`
	// IceServers là STUN/TURN trình duyệt dùng để xuyên NAT (từ TURN_URLS); trống thì bỏ qua.
	IceServers []IceServer `json:"ice_servers,omitempty"`
}

// IceServer khớp RTCIceServer của trình duyệt.
type IceServer struct {
	URLs       []string `json:"urls"`
	Username   string   `json:"username,omitempty"`
	Credential string   `json:"credential,omitempty"`
}

type voiceTokenEntry struct {
	tenant    string
	ext       string
	password  string
	expiresAt time.Time
}

type voiceTokenStore struct {
	mu     sync.Mutex
	ttl    time.Duration
	server string
	now    func() time.Time
	byExt  map[string]voiceTokenEntry // tenantID/ext -> token đang hiệu lực
	ice    []IceServer
	syncer VoiceTokenSyncer
}

func newVoiceTokenStore(server string, ttl time.Duration) *voiceTokenStore {
	return &voiceTokenStore{ttl: ttl, server: server, now: time.Now, byExt: make(map[string]voiceTokenEntry)}
}

// issue trả token còn hạn của máy nhánh (nhiều tab dùng chung), hoặc cấp token mới khi đã
// dùng quá 3/4 thời hạn: tab nào làm mới trước sẽ đổi mật khẩu, tab khác làm mới theo.
func (v *voiceTokenStore) issue(ctx context.Context, tenantID, ext string) (VoiceToken, error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	key := tenantID + "/" + ext
	now := v.now()
	e, ok := v.byExt[key]
	if !ok || e.expiresAt.Sub(now) < v.ttl/4 {
		e = voiceTokenEntry{tenant: tenantID, ext: ext, password: randHex(16), expiresAt: now.Add(v.ttl)}
		val, _ := json.Marshal(map[string]string{
			"type": "auth", "auth_type": "digest", "username": ext, "password": e.password,
		})
		if err := v.syncer.DBPut(ctx, voiceTokenFamily, tenancy.TokenAuthID(tenantID, ext), string(val)); err != nil {
			return VoiceToken{}, err
		}
		v.byExt[key] = e
	}
	return VoiceToken{Server: v.server, Extension: ext, Domain: tenancy.Domain(tenantID), Password: e.password, ExpiresAt: e.expiresAt, IceServers: v.ice}, nil
}

// revoke thu hồi ngay token của một máy nhánh (đổi người dùng / xóa nhân viên).
func (v *voiceTokenStore) revoke(ctx context.Context, tenantID, ext string) error {
	v.mu.Lock()
	defer v.mu.Unlock()
	if err := v.syncer.DBDel(ctx, voiceTokenFamily, tenancy.TokenAuthID(tenantID, ext)); err != nil {
		return err
	}
	delete(v.byExt, tenantID+"/"+ext)
	return nil
}

// revokeExpired xóa token hết hạn khỏi AstDB; trả số token đã thu hồi.
func (v *voiceTokenStore) revokeExpired(ctx context.Context) int {
	v.mu.Lock()
	defer v.mu.Unlock()
	n := 0
	for key, e := range v.byExt {
		if v.now().Before(e.expiresAt) {
			continue
		}
		if err := v.syncer.DBDel(ctx, voiceTokenFamily, tenancy.TokenAuthID(e.tenant, e.ext)); err == nil {
			delete(v.byExt, key)
			n++
		}
	}
	return n
}

// RunVoiceTokenRevoker thu hồi token hết hạn mỗi phút cho tới khi ctx bị hủy.
func (s *Server) RunVoiceTokenRevoker(ctx context.Context) {
	if s.voiceTokens == nil || s.voiceTokens.syncer == nil {
		return
	}
	t := time.NewTicker(time.Minute)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if n := s.voiceTokens.revokeExpired(ctx); n > 0 {
				s.logger.Info("voice-token hết hạn đã thu hồi", "count", n)
			}
		}
	}
}

func (s *Server) registerVoiceTokenRoutes() {
	s.mux.HandleFunc("POST /api/v1/voice-token", s.requireAuth([]string{"admin", "supervisor", "agent"}, s.handleVoiceToken))
}

// requireOwnExtension trả máy nhánh được gán cho agent (bảng agents). Agent xin máy khác hoặc chưa được gán
// thì ghi lỗi vào phản hồi và trả false.
func (s *Server) requireOwnExtension(w http.ResponseWriter, c auth.Claims, requested string) (string, bool) {
	own, err := s.store.AgentExtension(c.TenantID, c.Sub)
	if errors.Is(err, repository.ErrNotFound) {
		writeError(w, http.StatusForbidden, "no extension assigned to this agent")
		return "", false
	} else if err != nil {
		writeError(w, http.StatusInternalServerError, "lookup agent extension failed")
		return "", false
	}
	if requested != "" && requested != own {
		writeError(w, http.StatusForbidden, "agent may only use own extension")
		return "", false
	}
	return own, true
}

func (s *Server) handleVoiceToken(w http.ResponseWriter, r *http.Request) {
	if s.voiceTokens == nil || s.voiceTokens.syncer == nil {
		writeError(w, http.StatusServiceUnavailable, "voice token requires asterisk connection")
		return
	}
	c := claimsFrom(r)
	var req struct {
		Extension string `json:"extension"`
	}
	if r.ContentLength != 0 {
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid json")
			return
		}
	}

	ext := req.Extension
	if c.Role == "agent" {
		own, ok := s.requireOwnExtension(w, c, ext)
		if !ok {
			return
		}
		ext = own
	}
	if !reExtension.MatchString(ext) {
		writeError(w, http.StatusBadRequest, "extension must be 2-6 digits")
		return
	}

	tok, err := s.voiceTokens.issue(r.Context(), c.TenantID, ext)
	if err != nil {
		writeError(w, http.StatusBadGateway, "sync voice token to asterisk failed")
		return
	}
	// Không cho trình duyệt/proxy lưu cache phản hồi chứa mật khẩu.
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, tok)
}
