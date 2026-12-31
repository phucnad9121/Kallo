package httpapi

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/service"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/campaign"
	"github.com/phucnad9121/kallo/backend/internal/provisioning"
	"github.com/phucnad9121/kallo/backend/internal/realtime"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/video"
)

type ctxKey string

const claimsKey ctxKey = "claims"

// Server đóng gói HTTP router và các dependency của Core API.
type Server struct {
	mux          *http.ServeMux
	logger       *slog.Logger
	store        repository.Store
	tokens       *auth.TokenManager
	widgetTokens *auth.TokenManager // token của widget AI, khóa ký tách khỏi tokens
	provisioner  *provisioning.PJSIPProvisioner
	queueSyncer  QueueSyncer
	queuePauser  QueuePauser
	hub          *realtime.Hub
	presence     *realtime.PresenceService
	ai           *service.Service
	corsOrigin   string
	loginLimit   *loginLimiter
	bhStore      *businessHoursStore
	privacy      repository.PrivacyStore
	customers    repository.CustomerStore
	blStore      *blacklistStore
	telecom      *telecomStore
	integ        integrationConfig
	astdb        AstDBWriter
	blSyncer     BlacklistSyncer
	spyCtrl      SpyController
	voiceTokens  *voiceTokenStore
	tenants      repository.TenantStore
	queueProv    *provisioning.QueueProvisioner
	greetingsDir string
	campaigns    campaign.Store
	breaks       sync.Map // tenant/máy nhánh đang nghỉ: chiến dịch không đổ chuông
	readiness    map[string]func(context.Context) error
	video        *video.Service // nil = chưa bật gọi video
	guestLimit   *loginLimiter
}

func NewServer(logger *slog.Logger, opts ...Option) *Server {
	if logger == nil {
		logger = slog.Default()
	}
	s := &Server{
		mux:        http.NewServeMux(),
		logger:     logger,
		store:      repository.NewMemoryStore(),
		tokens:     auth.NewTokenManager(randHex(32)), // main.go luôn ghi đè bằng JWT_SECRET,
		hub:        realtime.NewHub(),
		corsOrigin: "*",
		loginLimit: newLoginLimiter(10, time.Minute),
		bhStore:    newBusinessHoursStore(),
		privacy:    repository.NewMemoryPrivacyStore(),
		tenants:    repository.NewMemoryTenantStore(),
		customers:  repository.NewMemoryCustomerStore(),
		blStore:    newBlacklistStore(),
		telecom:    newTelecomStore(),
		integ:      defaultIntegration(),
		campaigns:  campaign.NewMemoryStore(),
	}
	for _, opt := range opts {
		opt(s)
	}
	s.mux.HandleFunc("GET /api/v1/health", s.handleHealth)
	s.mux.HandleFunc("GET /health", s.handleHealth)
	s.mux.HandleFunc("GET /ready", s.handleReadiness)
	s.mux.HandleFunc("GET /api/v1/ready", s.handleReadiness)
	s.mux.HandleFunc("POST /api/v1/auth/login", s.handleLogin)
	s.mux.HandleFunc("GET /ws", s.hub.ServeWS(s.tokens))
	s.registerExtensionRoutes()
	s.registerPrivacyRoutes()
	s.registerQueueRoutes()
	s.registerTenantRoutes()
	s.registerGreetingRoutes()
	s.registerRingGroupRoutes()
	s.registerCallRoutes()
	s.registerStatsRoutes()
	s.registerAgentStatusRoutes()
	s.widgetTokens = s.tokens.Derive("ai-widget")
	s.registerAIRoutes()
	s.registerAIAnalysisRoutes()
	s.registerAISettingRoutes()
	s.registerBusinessHoursRoutes()
	s.registerCallbackRoutes()
	s.registerCustomerRoutes()
	s.registerCampaignRoutes()
	s.registerBlacklistRoutes()
	s.registerChanSpyRoutes()
	s.registerVoiceTokenRoutes()
	s.registerAgentRoutes()
	s.registerTelecomRoutes()
	s.registerIntegrationRoutes()
	s.registerIntegrationExtensionRoutes()
	s.registerVideoRoutes()
	return s
}

type Option func(*Server)

// WithVoiceTokens bật cấp voice-token: server là địa chỉ WebSocket SIP trả cho trình duyệt,
// ttl là thời hạn mỗi token, syncer ghi token vào AstDB.
func WithVoiceTokens(server string, ttl time.Duration, syncer VoiceTokenSyncer) Option {
	return func(s *Server) {
		s.voiceTokens = newVoiceTokenStore(server, ttl)
		s.voiceTokens.syncer = syncer
	}
}

// WithIceServers gắn STUN/TURN vào mọi voice-token (gọi sau WithVoiceTokens).
func WithIceServers(ice []IceServer) Option {
	return func(s *Server) {
		if s.voiceTokens != nil {
			s.voiceTokens.ice = ice
		}
	}
}

// WithCORSOrigin giới hạn origin được gọi API từ trình duyệt (mặc định "*").
func WithCORSOrigin(origin string) Option { return func(s *Server) { s.corsOrigin = origin } }

func WithStore(st repository.Store) Option          { return func(s *Server) { s.store = st } }
func WithTokenManager(tm *auth.TokenManager) Option { return func(s *Server) { s.tokens = tm } }
func WithProvisioner(p *provisioning.PJSIPProvisioner) Option {
	return func(s *Server) { s.provisioner = p }
}
func WithQueueSyncer(q QueueSyncer) Option            { return func(s *Server) { s.queueSyncer = q } }
func WithHub(h *realtime.Hub) Option                  { return func(s *Server) { s.hub = h } }
func WithPresence(p *realtime.PresenceService) Option { return func(s *Server) { s.presence = p } }
func WithQueuePauser(qp QueuePauser) Option           { return func(s *Server) { s.queuePauser = qp } }

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if applyCORS(w, r, s.corsOrigin) {
		return
	}
	s.mux.ServeHTTP(w, r)
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	if s.loginLimit != nil && !s.loginLimit.allow(clientIP(r)) {
		writeError(w, http.StatusTooManyRequests, "too many login attempts")
		return
	}
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	u, err := s.store.FindUserByEmail(req.Email)
	if err != nil || !auth.CheckPassword(u.PasswordHash, req.Password) {
		writeError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	tok, err := s.tokens.Sign(auth.Claims{Sub: u.ID, TenantID: u.TenantID, Role: u.Role}, 24*time.Hour)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "sign token failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"access_token": tok, "role": u.Role})
}

func (s *Server) requireAuth(allowedRoles []string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		hdr := r.Header.Get("Authorization")
		if !strings.HasPrefix(hdr, "Bearer ") {
			writeError(w, http.StatusUnauthorized, "missing bearer token")
			return
		}
		raw := strings.TrimPrefix(hdr, "Bearer ")
		var claims auth.Claims
		var err error
		if strings.HasPrefix(raw, apiKeyPrefix) {
			claims, err = s.authenticateAPIKey(raw) // khóa máy-với-máy của CRM
		} else {
			claims, err = s.tokens.Verify(raw)
		}
		if err != nil {
			writeError(w, http.StatusUnauthorized, err.Error())
			return
		}
		if len(allowedRoles) > 0 && !auth.HasRole(claims.Role, allowedRoles...) {
			writeError(w, http.StatusForbidden, "forbidden")
			return
		}
		if target := strings.TrimSpace(r.Header.Get(actAsTenantHeader)); target != "" {
			if claims, err = s.actAsTenant(claims, target); err != nil {
				writeError(w, http.StatusForbidden, err.Error())
				return
			}
		}
		ctx := context.WithValue(r.Context(), claimsKey, claims)
		next(w, r.WithContext(ctx))
	}
}

func claimsFrom(r *http.Request) auth.Claims {
	c, _ := r.Context().Value(claimsKey).(auth.Claims)
	return c
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// decodeJSON đọc thân JSON tối đa 1 MiB.
func decodeJSON(r *http.Request, v any) error {
	return json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20)).Decode(v)
}
