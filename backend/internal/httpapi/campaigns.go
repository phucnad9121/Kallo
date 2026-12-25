package httpapi

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/campaign"
)

const maxImport = 5000 // số khách tối đa mỗi lần nhập; danh sách lớn hơn chia nhiều lần

// WithCampaigns gắn kho chiến dịch gọi ra (mặc định trong bộ nhớ).
func WithCampaigns(st campaign.Store) Option { return func(s *Server) { s.campaigns = st } }

// CampaignAgentState trả trạng thái máy nhánh cho bộ quay số; nhân viên bấm nghỉ thì trả "break".
func (s *Server) CampaignAgentState(ctx context.Context, tenantID, ext string) string {
	if s.presence == nil {
		return "offline"
	}
	st := s.presence.GetStatus(ctx, tenantID, ext, ext).Status
	if _, onBreak := s.breaks.Load(tenantID + "/" + ext); onBreak && st == "available" {
		return "break"
	}
	return st
}

// NumberBlocked cho biết số có trong danh sách chặn của tenant không.
func (s *Server) NumberBlocked(tenantID, phone string) bool {
	return slices.ContainsFunc(s.blStore.list(tenantID), func(e BlacklistEntry) bool { return e.Number == phone })
}

func (s *Server) registerCampaignRoutes() {
	manage := []string{"admin", "supervisor"}
	s.mux.HandleFunc("GET /api/v1/campaigns", s.requireAuth(manage, s.handleListCampaigns))
	s.mux.HandleFunc("POST /api/v1/campaigns", s.requireAuth(manage, s.handleSaveCampaign))
	s.mux.HandleFunc("PUT /api/v1/campaigns/{id}", s.requireAuth(manage, s.handleSaveCampaign))
	s.mux.HandleFunc("DELETE /api/v1/campaigns/{id}", s.requireAuth(manage, s.handleDeleteCampaign))
	s.mux.HandleFunc("POST /api/v1/campaigns/{id}/status", s.requireAuth(manage, s.handleCampaignStatus))
	s.mux.HandleFunc("GET /api/v1/campaigns/{id}/contacts", s.requireAuth(manage, s.handleListContacts))
	s.mux.HandleFunc("POST /api/v1/campaigns/{id}/contacts", s.requireAuth(manage, s.handleImportContacts))
	all := []string{"admin", "supervisor", "agent"}
	s.mux.HandleFunc("GET /api/v1/campaign-contacts/mine", s.requireAuth(all, s.handleMyContacts))
	s.mux.HandleFunc("POST /api/v1/campaign-contacts/{id}/outcome", s.requireAuth(all, s.handleContactOutcome))
}

type campaignView struct {
	campaign.Campaign
	Stats   campaign.Stats `json:"stats"`
	InHours bool           `json:"in_hours"`
}

func campaignError(w http.ResponseWriter, err error) {
	if errors.Is(err, campaign.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	writeError(w, http.StatusInternalServerError, "campaign store failed")
}

func (s *Server) writeCampaign(w http.ResponseWriter, code int, c campaign.Campaign) {
	st, err := s.campaigns.Stats(c.ID)
	if err != nil {
		campaignError(w, err)
		return
	}
	writeJSON(w, code, campaignView{Campaign: c, Stats: st, InHours: c.InHours(time.Now())})
}

func (s *Server) handleListCampaigns(w http.ResponseWriter, r *http.Request) {
	list, err := s.campaigns.ListCampaigns(claimsFrom(r).TenantID)
	if err != nil {
		campaignError(w, err)
		return
	}
	out := make([]campaignView, 0, len(list))
	for _, c := range list {
		st, err := s.campaigns.Stats(c.ID)
		if err != nil {
			campaignError(w, err)
			return
		}
		out = append(out, campaignView{Campaign: c, Stats: st, InHours: c.InHours(time.Now())})
	}
	writeJSON(w, http.StatusOK, out)
}

// handleSaveCampaign tạo mới (POST) hoặc sửa cấu hình (PUT); trạng thái chạy/dừng đổi qua /status.
func (s *Server) handleSaveCampaign(w http.ResponseWriter, r *http.Request) {
	tenant, id := claimsFrom(r).TenantID, r.PathValue("id")
	c := campaign.Campaign{
		Status: campaign.Paused, Weekdays: []int{1, 2, 3, 4, 5}, StartTime: "08:00", EndTime: "17:00",
		MaxAttempts: 3, RetryMinutes: 60, WrapUp: 15, CreatedAt: time.Now().UTC(),
	}
	if id != "" {
		var err error
		if c, err = s.campaigns.GetCampaign(tenant, id); err != nil {
			campaignError(w, err)
			return
		}
	}
	status, created := c.Status, c.CreatedAt
	if err := decodeJSON(r, &c); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	// Các trường này không nhận từ client.
	c.ID, c.TenantID, c.Status, c.CreatedAt = id, tenant, status, created
	c.Name = strings.TrimSpace(c.Name)
	if msg := s.validateCampaign(&c); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	code := http.StatusOK
	if id == "" {
		c.ID, code = campaign.NewID("cmp-"), http.StatusCreated
	}
	if err := s.campaigns.SaveCampaign(c); err != nil {
		campaignError(w, err)
		return
	}
	s.writeCampaign(w, code, c)
}

func (s *Server) validateCampaign(c *campaign.Campaign) string {
	switch {
	case c.Name == "" || len([]rune(c.Name)) > 100:
		return "name must have 1-100 characters"
	case !reHHMM.MatchString(c.StartTime) || !reHHMM.MatchString(c.EndTime) || c.StartTime >= c.EndTime:
		return "start_time must be before end_time (HH:MM)"
	case c.MaxAttempts < 1 || c.MaxAttempts > 10:
		return "max_attempts must be 1-10"
	case c.RetryMinutes < 1 || c.RetryMinutes > 10080:
		return "retry_minutes must be 1-10080"
	case c.WrapUp < 0 || c.WrapUp > 600:
		return "wrap_up_seconds must be 0-600"
	case len(c.Weekdays) == 0:
		return "weekdays is required"
	case len(c.Agents) == 0:
		return "agents is required"
	}
	for _, d := range c.Weekdays {
		if d < 0 || d > 6 {
			return "weekdays must be 0-6"
		}
	}
	known := map[string]bool{}
	for _, e := range s.store.ListExtensions(c.TenantID) {
		known[e.Number] = true
	}
	for _, a := range c.Agents {
		if !known[a] {
			return "extension " + a + " not found"
		}
	}
	slices.Sort(c.Agents)
	c.Agents = slices.Compact(c.Agents)
	return ""
}

func (s *Server) handleCampaignStatus(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Status string `json:"status"`
	}
	if err := decodeJSON(r, &req); err != nil || (req.Status != campaign.Running && req.Status != campaign.Paused) {
		writeError(w, http.StatusBadRequest, "status must be running or paused")
		return
	}
	c, err := s.campaigns.GetCampaign(claimsFrom(r).TenantID, r.PathValue("id"))
	if err != nil {
		campaignError(w, err)
		return
	}
	if req.Status == campaign.Running {
		st, err := s.campaigns.Stats(c.ID)
		if err != nil {
			campaignError(w, err)
			return
		}
		if st.Open() == 0 {
			writeError(w, http.StatusConflict, "campaign has no contact left to call")
			return
		}
	}
	if err := s.campaigns.SetStatus(c.TenantID, c.ID, req.Status); err != nil {
		campaignError(w, err)
		return
	}
	c.Status = req.Status
	s.writeCampaign(w, http.StatusOK, c)
}

func (s *Server) handleDeleteCampaign(w http.ResponseWriter, r *http.Request) {
	c, err := s.campaigns.GetCampaign(claimsFrom(r).TenantID, r.PathValue("id"))
	if err != nil {
		campaignError(w, err)
		return
	}
	st, err := s.campaigns.Stats(c.ID)
	if err != nil {
		campaignError(w, err)
		return
	}
	if c.Status == campaign.Running || st.InProgress > 0 {
		writeError(w, http.StatusConflict, "pause the campaign and wait for calls to finish")
		return
	}
	if err := s.campaigns.DeleteCampaign(c.TenantID, c.ID); err != nil {
		campaignError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleListContacts(w http.ResponseWriter, r *http.Request) {
	c, err := s.campaigns.GetCampaign(claimsFrom(r).TenantID, r.PathValue("id"))
	if err != nil {
		campaignError(w, err)
		return
	}
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	size, _ := strconv.Atoi(q.Get("page_size"))
	if page < 1 {
		page = 1
	}
	if size < 1 || size > 200 {
		size = 50
	}
	list, total, err := s.campaigns.ListContacts(c.TenantID, c.ID, q.Get("status"), page, size)
	if err != nil {
		campaignError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": list, "total": total, "page": page, "page_size": size})
}

func (s *Server) handleImportContacts(w http.ResponseWriter, r *http.Request) {
	c, err := s.campaigns.GetCampaign(claimsFrom(r).TenantID, r.PathValue("id"))
	if err != nil {
		campaignError(w, err)
		return
	}
	var req struct {
		Contacts []struct {
			Phone string `json:"phone"`
			Name  string `json:"name"`
			Note  string `json:"note"`
		} `json:"contacts"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if len(req.Contacts) == 0 || len(req.Contacts) > maxImport {
		writeError(w, http.StatusBadRequest, "contacts must have 1-5000 rows")
		return
	}
	now := time.Now().UTC()
	valid := make([]campaign.Contact, 0, len(req.Contacts))
	invalid := []string{}
	for _, x := range req.Contacts {
		phone, ok := campaign.NormalizePhone(x.Phone)
		if !ok {
			invalid = append(invalid, clip(x.Phone, 40))
			continue
		}
		valid = append(valid, campaign.Contact{
			ID: campaign.NewID("cc-"), TenantID: c.TenantID, CampaignID: c.ID, Phone: phone,
			Name: clip(x.Name, 200), Note: clip(x.Note, 1000), Status: campaign.Pending, NextAt: now,
		})
	}
	added, err := s.campaigns.AddContacts(valid)
	if err != nil {
		campaignError(w, err)
		return
	}
	// Chiến dịch đã xong mà có khách mới: đưa về tạm dừng để người quản lý chủ động chạy lại.
	if added > 0 && c.Status == campaign.Completed {
		if err := s.campaigns.SetStatus(c.TenantID, c.ID, campaign.Paused); err != nil {
			campaignError(w, err)
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"added": added, "duplicates": len(valid) - added, "invalid": invalid})
}

// clip bỏ khoảng trắng thừa và cắt theo số ký tự.
func clip(v string, limit int) string {
	r := []rune(strings.TrimSpace(v))
	return string(r[:min(limit, len(r))])
}

// ownExtension trả máy nhánh được gán cho tài khoản đang đăng nhập.
func (s *Server) ownExtension(c auth.Claims) string {
	ext, _ := s.store.AgentExtension(c.TenantID, c.Sub)
	return ext
}

// handleMyContacts trả các khách vừa gọi tới máy nhánh của người dùng. Nhân viên chỉ xem máy của mình;
// quản lý được chọn máy bằng ?extension= vì tài khoản admin không gán máy nhánh.
func (s *Server) handleMyContacts(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	ext := s.ownExtension(c)
	if q := r.URL.Query().Get("extension"); q != "" && auth.HasRole(c.Role, "admin", "supervisor") {
		ext = q
	}
	if ext == "" {
		writeJSON(w, http.StatusOK, []campaign.Contact{})
		return
	}
	list, err := s.campaigns.AgentContacts(c.TenantID, ext, 20)
	if err != nil {
		campaignError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// handleContactOutcome ghi kết quả sau cuộc gọi: thành công, từ chối, hẹn gọi lại, sai số, không gọi nữa.
func (s *Server) handleContactOutcome(w http.ResponseWriter, r *http.Request) {
	claims := claimsFrom(r)
	var req struct {
		Outcome    string    `json:"outcome"`
		Note       string    `json:"note"`
		CallbackAt time.Time `json:"callback_at"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if !slices.Contains([]string{"success", "refused", "callback", "wrong_number", "dnc"}, req.Outcome) {
		writeError(w, http.StatusBadRequest, "invalid outcome")
		return
	}
	now := time.Now().UTC()
	if req.Outcome == "callback" && (!req.CallbackAt.After(now) || req.CallbackAt.After(now.AddDate(0, 6, 0))) {
		writeError(w, http.StatusBadRequest, "callback_at must be in the next 6 months")
		return
	}
	c, err := s.campaigns.GetContact(claims.TenantID, r.PathValue("id"))
	if err != nil {
		campaignError(w, err)
		return
	}
	if claims.Role == "agent" && (c.Agent == "" || c.Agent != s.ownExtension(claims)) {
		writeError(w, http.StatusForbidden, "contact belongs to another agent")
		return
	}
	if c.Status == campaign.Ringing || c.Status == campaign.Dialing {
		writeError(w, http.StatusConflict, campaign.ErrBusy.Error())
		return
	}
	before := c.Status
	c.Outcome, c.OutcomeNote = req.Outcome, clip(req.Note, 1000)
	switch req.Outcome {
	case "callback":
		c.Status, c.NextAt, c.PreferAgent, c.Attempts = campaign.Callback, req.CallbackAt.UTC(), c.Agent, 0
	case "dnc":
		c.Status = campaign.Blocked
	default:
		// Đã có kết quả thì không gọi thử lại nữa.
		c.Status, c.PreferAgent = campaign.Answered, ""
	}
	ok, err := s.campaigns.UpdateContact(c, before)
	if err != nil {
		campaignError(w, err)
		return
	}
	if !ok {
		writeError(w, http.StatusConflict, campaign.ErrBusy.Error())
		return
	}
	// Hẹn gọi lại trên chiến dịch đã xong: mở lại để tới giờ hệ thống tự gọi.
	if req.Outcome == "callback" {
		if camp, err := s.campaigns.GetCampaign(claims.TenantID, c.CampaignID); err == nil && camp.Status == campaign.Completed {
			if err := s.campaigns.SetStatus(claims.TenantID, camp.ID, campaign.Running); err != nil {
				campaignError(w, err)
				return
			}
		}
	}
	writeJSON(w, http.StatusOK, c)
}
