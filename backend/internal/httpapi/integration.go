package httpapi

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/webhook"
)

// apiKeyPrefix đánh dấu khóa máy-với-máy, phân biệt với JWT trong cùng header Authorization.
const apiKeyPrefix = "kallo_sk_"

// roleIntegration là vai trò gán cho request xác thực bằng API key (không đăng nhập Dashboard được).
const roleIntegration = "integration"

// integrationConfig gom phần cấu hình tích hợp CRM của Server.
type integrationConfig struct {
	store      repository.IntegrationStore
	dispatcher *webhook.Dispatcher
	signKey    []byte        // khóa HMAC ký URL ghi âm
	baseURL    string        // địa chỉ công khai của API, ví dụ https://api.kallo.vn
	recTTL     time.Duration // thời hạn URL ghi âm
	allowHTTP  bool          // cho phép webhook http:// (chỉ dev)
}

// WithIntegration bật tích hợp CRM với kho lưu trữ, bộ gửi webhook và khóa ký URL ghi âm.
func WithIntegration(st repository.IntegrationStore, d *webhook.Dispatcher, signKey []byte, baseURL string, recTTL time.Duration, allowHTTP bool) Option {
	return func(s *Server) {
		s.integ = integrationConfig{store: st, dispatcher: d, signKey: signKey, baseURL: strings.TrimRight(baseURL, "/"), recTTL: recTTL, allowHTTP: allowHTTP}
	}
}

func defaultIntegration() integrationConfig {
	st := repository.NewMemoryIntegrationStore()
	return integrationConfig{
		store: st, dispatcher: webhook.NewDispatcher(st, nil), signKey: []byte(randHex(32)),
		baseURL: "http://localhost:8081", recTTL: time.Hour, allowHTTP: true,
	}
}

// Dispatcher trả bộ gửi webhook để main.go phát sự kiện.
func (s *Server) Dispatcher() *webhook.Dispatcher { return s.integ.dispatcher }

func (s *Server) registerIntegrationRoutes() {
	admin := []string{"admin"}
	adminOrKey := []string{"admin", roleIntegration}
	s.mux.HandleFunc("POST /api/v1/integration/api-keys", s.requireAuth(admin, s.handleCreateAPIKey))
	s.mux.HandleFunc("GET /api/v1/integration/api-keys", s.requireAuth(admin, s.handleListAPIKeys))
	s.mux.HandleFunc("DELETE /api/v1/integration/api-keys/{id}", s.requireAuth(admin, s.handleDeleteAPIKey))
	s.mux.HandleFunc("GET /api/v1/integration/verify", s.requireAuth([]string{roleIntegration}, s.handleVerifyAPIKey))
	s.mux.HandleFunc("GET /api/v1/integration/numbers", s.requireAuth(adminOrKey, s.handleIntegrationNumbers))

	s.mux.HandleFunc("GET /api/v1/integration/webhooks", s.requireAuth(adminOrKey, s.handleListWebhooks))
	s.mux.HandleFunc("POST /api/v1/integration/webhooks", s.requireAuth(adminOrKey, s.handleCreateWebhook))
	s.mux.HandleFunc("PATCH /api/v1/integration/webhooks/{id}", s.requireAuth(adminOrKey, s.handleUpdateWebhook))
	s.mux.HandleFunc("DELETE /api/v1/integration/webhooks/{id}", s.requireAuth(adminOrKey, s.handleDeleteWebhook))
	s.mux.HandleFunc("POST /api/v1/integration/webhooks/{id}/rotate-secret", s.requireAuth(adminOrKey, s.handleRotateWebhook))
	s.mux.HandleFunc("POST /api/v1/integration/webhooks/{id}/test", s.requireAuth(adminOrKey, s.handleTestWebhook))
	s.mux.HandleFunc("GET /api/v1/integration/webhooks/{id}/deliveries", s.requireAuth(adminOrKey, s.handleWebhookDeliveries))

	// Không cần đăng nhập: quyền truy cập nằm trong chữ ký và thời hạn của URL.
	s.mux.HandleFunc("GET /api/v1/recordings/{id}", s.handleSignedRecording)
}

// authenticateAPIKey đổi khóa thành claims vai trò integration, hoặc lỗi nếu khóa sai/đã thu hồi.
func (s *Server) authenticateAPIKey(raw string) (auth.Claims, error) {
	k, err := s.integ.store.FindAPIKeyByHash(hashKey(raw))
	if err != nil {
		return auth.Claims{}, errors.New("invalid api key")
	}
	return auth.Claims{Sub: "apikey:" + k.ID, TenantID: k.TenantID, Role: roleIntegration}, nil
}

func hashKey(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

// ------------------------------------------------------------------ API key

func (s *Server) handleCreateAPIKey(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name string `json:"name"`
	}
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.Name) == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	raw := apiKeyPrefix + randHex(24)
	k := domain.APIKey{
		ID: "key_" + randHex(8), TenantID: claimsFrom(r).TenantID, Name: strings.TrimSpace(req.Name),
		Prefix: raw[:len(apiKeyPrefix)+6], Hash: hashKey(raw), CreatedAt: time.Now().UTC(),
	}
	if err := s.integ.store.CreateAPIKey(k); err != nil {
		writeError(w, http.StatusInternalServerError, "create api key failed")
		return
	}
	// Khóa gốc chỉ trả về đúng một lần.
	writeJSON(w, http.StatusCreated, map[string]any{"api_key": k, "key": raw})
}

func (s *Server) handleListAPIKeys(w http.ResponseWriter, r *http.Request) {
	items := s.integ.store.ListAPIKeys(claimsFrom(r).TenantID)
	if items == nil {
		items = []domain.APIKey{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleDeleteAPIKey(w http.ResponseWriter, r *http.Request) {
	if err := s.integ.store.DeleteAPIKey(claimsFrom(r).TenantID, r.PathValue("id")); err != nil {
		writeError(w, http.StatusNotFound, "api key not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleVerifyAPIKey: CRM gọi khi người dùng bấm "Kết nối" để kiểm tra khóa.
func (s *Server) handleVerifyAPIKey(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	writeJSON(w, http.StatusOK, map[string]any{
		"valid":     true,
		"tenant_id": c.TenantID,
		"key_id":    strings.TrimPrefix(c.Sub, "apikey:"),
		"events":    webhook.SupportedEvents,
	})
}

// ------------------------------------------------------------------ Webhook

type webhookView struct {
	domain.WebhookEndpoint
	Secret string `json:"secret,omitempty"` // chỉ có khi tạo mới hoặc xoay vòng
}

func (s *Server) validateWebhook(rawURL string, events []string) string {
	u, err := url.Parse(rawURL)
	if err != nil || u.Host == "" || (u.Scheme != "https" && !(u.Scheme == "http" && s.integ.allowHTTP)) {
		return "url must be an absolute https:// URL"
	}
	if len(events) == 0 {
		return "events is required"
	}
	for _, e := range events {
		if !slices.Contains(webhook.SupportedEvents, e) {
			return "unsupported event: " + e
		}
	}
	return ""
}

func (s *Server) handleListWebhooks(w http.ResponseWriter, r *http.Request) {
	items := []webhookView{}
	for _, ep := range s.integ.store.ListWebhooks(claimsFrom(r).TenantID) {
		items = append(items, webhookView{WebhookEndpoint: ep})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleCreateWebhook(w http.ResponseWriter, r *http.Request) {
	var req struct {
		URL    string   `json:"url"`
		Events []string `json:"events"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if len(req.Events) == 0 {
		req.Events = webhook.SupportedEvents
	}
	if msg := s.validateWebhook(req.URL, req.Events); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	ep := domain.WebhookEndpoint{
		ID: "wh_" + randHex(8), TenantID: claimsFrom(r).TenantID, URL: req.URL, Events: req.Events,
		Secret: "whsec_" + randHex(24), CreatedAt: time.Now().UTC(),
	}
	if err := s.integ.store.SaveWebhook(ep); err != nil {
		writeError(w, http.StatusInternalServerError, "save webhook failed")
		return
	}
	writeJSON(w, http.StatusCreated, webhookView{WebhookEndpoint: ep, Secret: ep.Secret})
}

func (s *Server) handleUpdateWebhook(w http.ResponseWriter, r *http.Request) {
	ep, ok := s.webhookFrom(w, r)
	if !ok {
		return
	}
	var req struct {
		URL    *string  `json:"url"`
		Events []string `json:"events"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if req.URL != nil {
		ep.URL = *req.URL
	}
	if req.Events != nil {
		ep.Events = req.Events
	}
	if msg := s.validateWebhook(ep.URL, ep.Events); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	if err := s.integ.store.SaveWebhook(ep); err != nil {
		writeError(w, http.StatusInternalServerError, "save webhook failed")
		return
	}
	writeJSON(w, http.StatusOK, webhookView{WebhookEndpoint: ep})
}

func (s *Server) handleDeleteWebhook(w http.ResponseWriter, r *http.Request) {
	if err := s.integ.store.DeleteWebhook(claimsFrom(r).TenantID, r.PathValue("id")); err != nil {
		writeError(w, http.StatusNotFound, "webhook not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleRotateWebhook cấp bí mật mới; bí mật cũ vẫn được ký kèm thêm 24 giờ.
func (s *Server) handleRotateWebhook(w http.ResponseWriter, r *http.Request) {
	ep, ok := s.webhookFrom(w, r)
	if !ok {
		return
	}
	ep.PrevSecret, ep.PrevExpiresAt = ep.Secret, time.Now().UTC().Add(24*time.Hour)
	ep.Secret = "whsec_" + randHex(24)
	if err := s.integ.store.SaveWebhook(ep); err != nil {
		writeError(w, http.StatusInternalServerError, "save webhook failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"webhook": webhookView{WebhookEndpoint: ep, Secret: ep.Secret}, "previous_secret_expires_at": ep.PrevExpiresAt,
	})
}

func (s *Server) handleTestWebhook(w http.ResponseWriter, r *http.Request) {
	ep, ok := s.webhookFrom(w, r)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	code, err := s.integ.dispatcher.SendTest(ctx, ep)
	res := map[string]any{"delivered": err == nil, "status_code": code}
	if err != nil {
		res["error"] = err.Error()
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleWebhookDeliveries(w http.ResponseWriter, r *http.Request) {
	ep, ok := s.webhookFrom(w, r)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": s.integ.dispatcher.Deliveries(ep.TenantID, ep.ID)})
}

func (s *Server) webhookFrom(w http.ResponseWriter, r *http.Request) (domain.WebhookEndpoint, bool) {
	ep, err := s.integ.store.GetWebhook(claimsFrom(r).TenantID, r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusNotFound, "webhook not found")
		return ep, false
	}
	return ep, true
}

// ------------------------------------------------- Cuộc gọi cho hệ thống ngoài

// CallView là CDR trả ra ngoài: thay đường dẫn file nội bộ bằng URL ghi âm ký tạm thời.
type CallView struct {
	domain.CallLog
	RecordingPath         string     `json:"recording_path,omitempty"` // ẩn đường dẫn trong container
	RecordingURL          string     `json:"recording_url,omitempty"`
	RecordingURLExpiresAt *time.Time `json:"recording_url_expires_at,omitempty"`
}

// CallView dựng CDR kèm URL ghi âm (nếu có file). Dùng cả cho payload webhook call.ended.
func (s *Server) CallView(c domain.CallLog) CallView {
	v := CallView{CallLog: c}
	if c.RecordingPath != "" {
		exp := time.Now().UTC().Add(s.integ.recTTL).Truncate(time.Second)
		v.RecordingURL = s.signedRecordingURL(c.ID, exp)
		v.RecordingURLExpiresAt = &exp
	}
	return v
}

func (s *Server) recordingSig(id string, exp int64) string {
	mac := hmac.New(sha256.New, s.integ.signKey)
	mac.Write([]byte(id + "." + strconv.FormatInt(exp, 10)))
	return hex.EncodeToString(mac.Sum(nil))
}

func (s *Server) signedRecordingURL(id string, exp time.Time) string {
	q := url.Values{"exp": {strconv.FormatInt(exp.Unix(), 10)}, "sig": {s.recordingSig(id, exp.Unix())}}
	return s.integ.baseURL + "/api/v1/recordings/" + url.PathEscape(id) + "?" + q.Encode()
}

func (s *Server) handleSignedRecording(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	exp, err := strconv.ParseInt(r.URL.Query().Get("exp"), 10, 64)
	sig := r.URL.Query().Get("sig")
	if err != nil || !hmac.Equal([]byte(sig), []byte(s.recordingSig(id, exp))) {
		writeError(w, http.StatusForbidden, "invalid signature")
		return
	}
	if time.Now().Unix() > exp {
		writeError(w, http.StatusGone, "link expired")
		return
	}
	call, err := s.store.GetCallLog(id)
	if err != nil || call.RecordingPath == "" {
		writeError(w, http.StatusNotFound, "recording not available")
		return
	}
	f, err := os.Open(call.RecordingPath)
	if err != nil {
		writeError(w, http.StatusNotFound, "recording file missing")
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "stat recording failed")
		return
	}
	w.Header().Set("Content-Type", "audio/wav")
	w.Header().Set("Cache-Control", "private, max-age=300")
	http.ServeContent(w, r, filepath.Base(call.RecordingPath), info.ModTime(), f)
}

func (s *Server) handleCallByLinkedID(w http.ResponseWriter, r *http.Request) {
	c, err := s.store.GetCallLogByLinkedID(claimsFrom(r).TenantID, r.URL.Query().Get("linked_id"))
	if err != nil {
		writeError(w, http.StatusNotFound, "call not found")
		return
	}
	writeJSON(w, http.StatusOK, s.CallView(c))
}
