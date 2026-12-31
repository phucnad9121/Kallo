package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// Cấu hình viễn thông (SIP Trunk, đầu số DID, định tuyến vào/ra) theo tenant.
// Hiện chỉ lưu cấu hình; khi có trunk thật, sinh pjsip.conf/dialplan từ đây (xem config-preview).

var (
	reTrunkName = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{1,31}$`)
	reDID       = regexp.MustCompile(`^\+?[0-9]{3,15}$`)
	rePrefix    = regexp.MustCompile(`^[0-9XZN.+]{1,16}$`) // mẫu dialplan Asterisk: X=0-9, Z=1-9, N=2-9
	reCodecs    = regexp.MustCompile(`^[a-z0-9]+(,[a-z0-9]+)*$`)
)

type Trunk struct {
	Name      string    `json:"name"`
	Provider  string    `json:"provider"`
	Host      string    `json:"host"`
	Port      int       `json:"port"`
	AuthMode  string    `json:"auth_mode"` // ip | register
	Username  string    `json:"username,omitempty"`
	Password  string    `json:"password,omitempty"` // chỉ nhận vào, không trả ra
	Codecs    string    `json:"codecs"`
	CreatedAt time.Time `json:"created_at"`
}

type DID struct {
	Number    string    `json:"number"`
	Kind      string    `json:"kind"` // hotline | fixed | mobile
	Trunk     string    `json:"trunk"`
	CreatedAt time.Time `json:"created_at"`
}

type InboundRoute struct {
	DID        string `json:"did"`
	TargetType string `json:"target_type"` // queue | extension | ivr
	Target     string `json:"target"`
}

type OutboundRoute struct {
	ID       string `json:"id"`
	Prefix   string `json:"prefix"`
	Trunk    string `json:"trunk"`
	CallerID string `json:"caller_id"`
}

type telecomConfig struct {
	trunks     map[string]Trunk
	dids       map[string]DID
	inbound    map[string]InboundRoute
	outbound   map[string]OutboundRoute
	ringGroups map[string]RingGroup
}

type telecomStore struct {
	mu      sync.Mutex
	byTen   map[string]*telecomConfig
	persist repository.PBXConfigStore // nil: chỉ giữ trong bộ nhớ
}

// telecomSnapshot là dạng JSON lưu vào pbx_config (gồm cả mật khẩu trunk để đăng ký lại).
type telecomSnapshot struct {
	Trunks     []Trunk         `json:"trunks"`
	DIDs       []DID           `json:"dids"`
	Inbound    []InboundRoute  `json:"inbound"`
	Outbound   []OutboundRoute `json:"outbound"`
	RingGroups []RingGroup     `json:"ring_groups"`
}

func newTelecomConfig() *telecomConfig {
	return &telecomConfig{trunks: map[string]Trunk{}, dids: map[string]DID{}, inbound: map[string]InboundRoute{}, outbound: map[string]OutboundRoute{}, ringGroups: map[string]RingGroup{}}
}

// update như with nhưng ghi lại cấu hình của tenant xuống kho bền vững sau khi sửa.
func (t *telecomStore) update(tenantID string, fn func(c *telecomConfig)) error {
	t.mu.Lock()
	defer t.mu.Unlock()
	c := t.byTen[tenantID]
	if c == nil {
		c = newTelecomConfig()
		t.byTen[tenantID] = c
	}
	fn(c)
	if t.persist == nil {
		return nil
	}
	data, err := json.Marshal(telecomSnapshot{sortedValues(c.trunks), sortedValues(c.dids), sortedValues(c.inbound), sortedValues(c.outbound), sortedValues(c.ringGroups)})
	if err != nil {
		return err
	}
	return t.persist.SavePBXConfig(tenantID, data)
}

// load nạp cấu hình mọi tenant từ kho bền vững (gọi một lần khi khởi động).
func (t *telecomStore) load() error {
	if t.persist == nil {
		return nil
	}
	all, err := t.persist.LoadPBXConfigs()
	if err != nil {
		return err
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	for ten, data := range all {
		var snap telecomSnapshot
		if err := json.Unmarshal(data, &snap); err != nil {
			return fmt.Errorf("pbx_config %s: %w", ten, err)
		}
		c := newTelecomConfig()
		for _, x := range snap.Trunks {
			c.trunks[x.Name] = x
		}
		for _, x := range snap.DIDs {
			c.dids[x.Number] = x
		}
		for _, x := range snap.Inbound {
			c.inbound[x.DID] = x
		}
		for _, x := range snap.Outbound {
			c.outbound[x.ID] = x
		}
		for _, x := range snap.RingGroups {
			c.ringGroups[x.Number] = x
		}
		t.byTen[ten] = c
	}
	return nil
}

func newTelecomStore() *telecomStore { return &telecomStore{byTen: map[string]*telecomConfig{}} }

// drop bỏ cấu hình của tenant khỏi bộ nhớ (bản trong Postgres đã xoá cùng tenant).
func (t *telecomStore) drop(tenantID string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.byTen, tenantID)
}

// with khóa store và trả cấu hình của tenant (tạo mới nếu chưa có).
func (t *telecomStore) with(tenantID string, fn func(c *telecomConfig)) {
	t.mu.Lock()
	defer t.mu.Unlock()
	c := t.byTen[tenantID]
	if c == nil {
		c = newTelecomConfig()
		t.byTen[tenantID] = c
	}
	fn(c)
}

// didOwner trả tenant đang giữ số DID ("" nếu chưa ai giữ).
func (t *telecomStore) didOwner(number string) string {
	t.mu.Lock()
	defer t.mu.Unlock()
	for ten, c := range t.byTen {
		if _, ok := c.dids[number]; ok {
			return ten
		}
	}
	return ""
}

var reExtNumber = regexp.MustCompile(`^[0-9]{2,6}$`)

// validInboundTarget: đích được ghi vào AstDB và dùng trong dialplan nên kiểm tra chặt.
func validInboundTarget(ir InboundRoute) bool {
	switch ir.TargetType {
	case "queue":
		return reQueueName.MatchString(ir.Target)
	case "extension":
		return reExtNumber.MatchString(ir.Target)
	case "ringgroup":
		return reRingGroup.MatchString(ir.Target)
	default: // ivr: hiện chỉ có kịch bản chính
		return ir.Target == "main"
	}
}

func sortedValues[T any](m map[string]T) []T {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	out := make([]T, 0, len(m))
	for _, k := range keys {
		out = append(out, m[k])
	}
	return out
}

func (s *Server) registerTelecomRoutes() {
	read := []string{"admin", "supervisor"}
	admin := []string{"admin"}
	s.mux.HandleFunc("GET /api/v1/pbx/trunks", s.requireAuth(read, s.handleListTrunks))
	s.mux.HandleFunc("POST /api/v1/pbx/trunks", s.requireAuth(admin, s.handleCreateTrunk))
	s.mux.HandleFunc("DELETE /api/v1/pbx/trunks/{name}", s.requireAuth(admin, s.handleDeleteTrunk))
	s.mux.HandleFunc("GET /api/v1/pbx/dids", s.requireAuth(read, s.handleListDIDs))
	s.mux.HandleFunc("POST /api/v1/pbx/dids", s.requireAuth(admin, s.handleCreateDID))
	s.mux.HandleFunc("DELETE /api/v1/pbx/dids/{number}", s.requireAuth(admin, s.handleDeleteDID))
	s.mux.HandleFunc("GET /api/v1/pbx/routes/inbound", s.requireAuth(read, s.handleListInbound))
	s.mux.HandleFunc("PUT /api/v1/pbx/routes/inbound", s.requireAuth(admin, s.handlePutInbound))
	s.mux.HandleFunc("DELETE /api/v1/pbx/routes/inbound/{did}", s.requireAuth(admin, s.handleDeleteInbound))
	s.mux.HandleFunc("GET /api/v1/pbx/routes/outbound", s.requireAuth(read, s.handleListOutbound))
	s.mux.HandleFunc("POST /api/v1/pbx/routes/outbound", s.requireAuth(admin, s.handleCreateOutbound))
	s.mux.HandleFunc("DELETE /api/v1/pbx/routes/outbound/{id}", s.requireAuth(admin, s.handleDeleteOutbound))
	s.mux.HandleFunc("GET /api/v1/pbx/config-preview", s.requireAuth(read, s.handleConfigPreview))
}

func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return false
	}
	return true
}

func publicTrunk(t Trunk) Trunk {
	t.Password = ""
	return t
}

// ---- SIP Trunks ----

func (s *Server) handleListTrunks(w http.ResponseWriter, r *http.Request) {
	var out []Trunk
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) {
		for _, t := range sortedValues(c.trunks) {
			out = append(out, publicTrunk(t))
		}
	})
	writeJSON(w, http.StatusOK, nonNil(out))
}

func validateTrunk(t *Trunk) string {
	t.Name = strings.ToLower(strings.TrimSpace(t.Name))
	t.Host = strings.TrimSpace(t.Host)
	t.Codecs = strings.ToLower(strings.ReplaceAll(t.Codecs, " ", ""))
	if t.Port == 0 {
		t.Port = 5060
	}
	if t.Codecs == "" {
		t.Codecs = "ulaw,alaw"
	}
	switch {
	case !reTrunkName.MatchString(t.Name):
		return "name must be 2-32 chars of a-z, 0-9, - or _"
	case t.Host == "" || strings.ContainsAny(t.Host, " /;[]"):
		return "host is invalid"
	case t.Port < 1 || t.Port > 65535:
		return "port is invalid"
	case !reCodecs.MatchString(t.Codecs):
		return "codecs is invalid"
	case t.AuthMode != "ip" && t.AuthMode != "register":
		return "auth_mode must be ip or register"
	case t.AuthMode == "register" && (t.Username == "" || t.Password == ""):
		return "username and password are required for register"
	}
	return ""
}

func (s *Server) handleCreateTrunk(w http.ResponseWriter, r *http.Request) {
	var t Trunk
	if !decode(w, r, &t) {
		return
	}
	if msg := validateTrunk(&t); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	t.CreatedAt = time.Now().UTC()
	conflict := false
	if err := s.telecom.update(claimsFrom(r).TenantID, func(c *telecomConfig) {
		if _, ok := c.trunks[t.Name]; ok {
			conflict = true
			return
		}
		c.trunks[t.Name] = t
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if conflict {
		writeError(w, http.StatusConflict, "trunk already exists")
		return
	}
	writeJSON(w, http.StatusCreated, publicTrunk(t))
}

func (s *Server) handleDeleteTrunk(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	inUse := false
	if err := s.telecom.update(claimsFrom(r).TenantID, func(c *telecomConfig) {
		for _, d := range c.dids {
			inUse = inUse || d.Trunk == name
		}
		for _, o := range c.outbound {
			inUse = inUse || o.Trunk == name
		}
		if !inUse {
			delete(c.trunks, name)
		}
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if inUse {
		writeError(w, http.StatusConflict, "trunk is used by a DID or outbound route")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---- Đầu số DID ----

func (s *Server) handleListDIDs(w http.ResponseWriter, r *http.Request) {
	var out []DID
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) { out = sortedValues(c.dids) })
	writeJSON(w, http.StatusOK, nonNil(out))
}

func (s *Server) handleCreateDID(w http.ResponseWriter, r *http.Request) {
	var d DID
	if !decode(w, r, &d) {
		return
	}
	d.Number = strings.TrimSpace(d.Number)
	if !reDID.MatchString(d.Number) {
		writeError(w, http.StatusBadRequest, "number is invalid")
		return
	}
	if d.Kind != "hotline" && d.Kind != "fixed" && d.Kind != "mobile" {
		writeError(w, http.StatusBadRequest, "kind must be hotline, fixed or mobile")
		return
	}
	d.CreatedAt = time.Now().UTC()
	tenantID := claimsFrom(r).TenantID
	// Một số DID chỉ thuộc một tenant: cuộc gọi vào được định tuyến theo số.
	if owner := s.telecom.didOwner(d.Number); owner != "" {
		writeError(w, http.StatusConflict, "did already exists")
		return
	}
	status, msg := http.StatusCreated, ""
	// Trunk thường thuộc nhà vận hành: tenant khách hàng dùng chung trunk của tenant mặc định.
	sharedTrunk, first := false, false
	if tenantID != tenancy.Default {
		s.telecom.with(tenancy.Default, func(c *telecomConfig) { _, sharedTrunk = c.trunks[d.Trunk] })
	}
	if err := s.telecom.update(tenantID, func(c *telecomConfig) {
		if _, ok := c.trunks[d.Trunk]; !ok && !sharedTrunk {
			status, msg = http.StatusBadRequest, "trunk not found"
		} else if _, ok := c.dids[d.Number]; ok {
			status, msg = http.StatusConflict, "did already exists"
		} else {
			// Số hotline đầu tiên của tenant là số gọi ra; thêm số sau không đổi số gọi ra.
			first = earliestHotline(c, "") == ""
			c.dids[d.Number] = d
		}
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if msg != "" {
		writeError(w, status, msg)
		return
	}
	// did/<số> = tenant: [from-trunk] đọc để biết cuộc gọi vào thuộc tenant nào.
	if s.astdb != nil {
		if err := s.astdb.DBPut(r.Context(), "did", d.Number, tenantID); err != nil {
			s.logger.Warn("astdb did put failed", "did", d.Number, "error", err)
		}
		// hotline/<tenant>: số hiện khi tenant gọi ra; [outbound-trunk] lùi về VIETTEL_HOTLINE nếu chưa có.
		if d.Kind == "hotline" && first {
			if err := s.astdb.DBPut(r.Context(), "hotline", tenantID, strings.TrimPrefix(d.Number, "+")); err != nil {
				s.logger.Warn("astdb hotline put failed", "tenant", tenantID, "error", err)
			}
		}
	}
	writeJSON(w, status, d)
}

func (s *Server) handleDeleteDID(w http.ResponseWriter, r *http.Request) {
	num := r.PathValue("number")
	tenantID := claimsFrom(r).TenantID
	owned, wasHotline, next := false, false, ""
	if err := s.telecom.update(tenantID, func(c *telecomConfig) {
		var cur DID
		cur, owned = c.dids[num]
		wasHotline = cur.Kind == "hotline"
		// Xóa số hotline: chuyển sang hotline gán sớm nhất còn lại của tenant (nếu có).
		next = strings.TrimPrefix(earliestHotline(c, num), "+")
		delete(c.dids, num)
		delete(c.inbound, num) // bỏ luôn định tuyến vào của số này
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if owned && s.astdb != nil {
		_ = s.astdb.DBDel(r.Context(), "did", num)
		_ = s.astdb.DBDel(r.Context(), "didroute", num)
		if !wasHotline {
			// số thường: hotline của tenant không đổi
		} else if next != "" {
			_ = s.astdb.DBPut(r.Context(), "hotline", tenantID, next)
		} else {
			_ = s.astdb.DBDel(r.Context(), "hotline", tenantID)
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---- Định tuyến vào: mỗi DID một đích ----

func (s *Server) handleListInbound(w http.ResponseWriter, r *http.Request) {
	var out []InboundRoute
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) { out = sortedValues(c.inbound) })
	writeJSON(w, http.StatusOK, nonNil(out))
}

func (s *Server) handlePutInbound(w http.ResponseWriter, r *http.Request) {
	var ir InboundRoute
	if !decode(w, r, &ir) {
		return
	}
	ir.Target = strings.TrimSpace(ir.Target)
	if ir.TargetType != "queue" && ir.TargetType != "extension" && ir.TargetType != "ivr" && ir.TargetType != "ringgroup" {
		writeError(w, http.StatusBadRequest, "target_type must be queue, extension, ringgroup or ivr")
		return
	}
	if !validInboundTarget(ir) {
		writeError(w, http.StatusBadRequest, "target is invalid")
		return
	}
	found, rgMissing := false, false
	if err := s.telecom.update(claimsFrom(r).TenantID, func(c *telecomConfig) {
		if _, ok := c.ringGroups[ir.Target]; ir.TargetType == "ringgroup" && !ok {
			rgMissing = true
			return
		}
		if _, found = c.dids[ir.DID]; found {
			c.inbound[ir.DID] = ir
		}
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if rgMissing {
		writeError(w, http.StatusBadRequest, "ring group not found")
		return
	}
	if !found {
		writeError(w, http.StatusBadRequest, "did not found")
		return
	}
	// didroute/<số> = "<loại>:<đích>": [from-trunk] rẽ nhánh theo đây (chưa có thì vào IVR).
	if s.astdb != nil {
		if err := s.astdb.DBPut(r.Context(), "didroute", ir.DID, ir.TargetType+":"+ir.Target); err != nil {
			s.logger.Warn("astdb didroute put failed", "did", ir.DID, "error", err)
		}
	}
	writeJSON(w, http.StatusOK, ir)
}

func (s *Server) handleDeleteInbound(w http.ResponseWriter, r *http.Request) {
	did := r.PathValue("did")
	owned := false
	if err := s.telecom.update(claimsFrom(r).TenantID, func(c *telecomConfig) {
		_, owned = c.inbound[did]
		delete(c.inbound, did)
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if owned && s.astdb != nil {
		_ = s.astdb.DBDel(r.Context(), "didroute", did)
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---- Định tuyến ra: theo tiền tố số đích ----

func (s *Server) handleListOutbound(w http.ResponseWriter, r *http.Request) {
	var out []OutboundRoute
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) { out = sortedValues(c.outbound) })
	writeJSON(w, http.StatusOK, nonNil(out))
}

func (s *Server) handleCreateOutbound(w http.ResponseWriter, r *http.Request) {
	var o OutboundRoute
	if !decode(w, r, &o) {
		return
	}
	o.Prefix = strings.ToUpper(strings.TrimSpace(o.Prefix))
	o.CallerID = strings.TrimSpace(o.CallerID)
	if !rePrefix.MatchString(o.Prefix) {
		writeError(w, http.StatusBadRequest, "prefix is invalid")
		return
	}
	if o.CallerID != "" && !reDID.MatchString(o.CallerID) {
		writeError(w, http.StatusBadRequest, "caller_id is invalid")
		return
	}
	o.ID = "or-" + o.Prefix
	status, msg := http.StatusCreated, ""
	if err := s.telecom.update(claimsFrom(r).TenantID, func(c *telecomConfig) {
		if _, ok := c.trunks[o.Trunk]; !ok {
			status, msg = http.StatusBadRequest, "trunk not found"
		} else if _, ok := c.outbound[o.ID]; ok {
			status, msg = http.StatusConflict, "prefix already routed"
		} else {
			c.outbound[o.ID] = o
		}
	}); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if msg != "" {
		writeError(w, status, msg)
		return
	}
	writeJSON(w, status, o)
}

func (s *Server) handleDeleteOutbound(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.telecom.update(claimsFrom(r).TenantID, func(c *telecomConfig) { delete(c.outbound, id) }); err != nil {
		s.logger.Error("save pbx config failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---- Bản xem trước cấu hình Asterisk sinh từ dữ liệu đã lưu ----

func (s *Server) handleConfigPreview(w http.ResponseWriter, r *http.Request) {
	var pj, ext strings.Builder
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) {
		pj.WriteString(renderPJSIP(sortedValues(c.trunks)))
		ext.WriteString(renderDialplan(claimsFrom(r).TenantID, sortedValues(c.inbound), sortedValues(c.outbound)))
	})
	writeJSON(w, http.StatusOK, map[string]string{"pjsip": pj.String(), "extensions": ext.String()})
}

func renderPJSIP(trunks []Trunk) string {
	if len(trunks) == 0 {
		return "; Chưa có SIP Trunk\n"
	}
	var b strings.Builder
	for _, t := range trunks {
		fmt.Fprintf(&b, "; %s (%s)\n", t.Name, t.Provider)
		fmt.Fprintf(&b, "[%s]\ntype=endpoint\ncontext=from-trunk\ndisallow=all\nallow=%s\naors=%s\n", t.Name, t.Codecs, t.Name)
		if t.AuthMode == "register" {
			fmt.Fprintf(&b, "outbound_auth=%s-auth\n\n[%s-auth]\ntype=auth\nauth_type=userpass\nusername=%s\npassword=********\n", t.Name, t.Name, t.Username)
			fmt.Fprintf(&b, "\n[%s-reg]\ntype=registration\noutbound_auth=%s-auth\nserver_uri=sip:%s:%d\nclient_uri=sip:%s@%s\n", t.Name, t.Name, t.Host, t.Port, t.Username, t.Host)
		}
		fmt.Fprintf(&b, "\n[%s]\ntype=aor\ncontact=sip:%s:%d\n", t.Name, t.Host, t.Port)
		fmt.Fprintf(&b, "\n[%s-identify]\ntype=identify\nendpoint=%s\nmatch=%s\n\n", t.Name, t.Name, t.Host)
	}
	return b.String()
}

func renderDialplan(tenantID string, in []InboundRoute, out []OutboundRoute) string {
	var b strings.Builder
	b.WriteString("[from-trunk]\n")
	for _, r := range in {
		switch r.TargetType {
		case "queue":
			fmt.Fprintf(&b, "exten => %s,1,Set(TENANT=%s)\n same => n,Queue(%s)\n", r.DID, tenantID, tenancy.QueueName(tenantID, r.Target))
		case "extension":
			fmt.Fprintf(&b, "exten => %s,1,Set(TENANT=%s)\n same => n,Dial(PJSIP/%s,30)\n", r.DID, tenantID, tenancy.Endpoint(tenantID, r.Target))
		case "ivr":
			fmt.Fprintf(&b, "exten => %s,1,Set(TENANT=%s)\n same => n,Goto(ivr-main,s,1)\n", r.DID, tenantID)
		}
	}
	b.WriteString("\n[outbound]\n")
	for _, o := range out {
		if o.CallerID != "" {
			fmt.Fprintf(&b, "exten => _%s,1,Set(CALLERID(num)=%s)\n same => n,Dial(PJSIP/${EXTEN}@%s,60)\n", o.Prefix, o.CallerID, o.Trunk)
		} else {
			fmt.Fprintf(&b, "exten => _%s,1,Dial(PJSIP/${EXTEN}@%s,60)\n", o.Prefix, o.Trunk)
		}
	}
	return b.String()
}

func nonNil[T any](v []T) []T {
	if v == nil {
		return []T{}
	}
	return v
}

// WithPBXConfigStore lưu trunk/DID/định tuyến xuống kho bền vững (Postgres khi có DATABASE_URL).
func WithPBXConfigStore(ps repository.PBXConfigStore) Option {
	return func(s *Server) { s.telecom.persist = ps }
}

// LoadTelecom nạp cấu hình viễn thông đã lưu và đẩy lại khóa định tuyến DID vào AstDB
// (AstDB mất khi container Asterisk được tạo lại). Trả số DID đã đồng bộ.
func (s *Server) LoadTelecom(ctx context.Context) (int, error) {
	if err := s.telecom.load(); err != nil {
		return 0, err
	}
	if s.astdb == nil {
		return 0, nil
	}
	type kv struct{ fam, key, val string }
	var puts []kv
	s.telecom.mu.Lock()
	for ten, c := range s.telecom.byTen {
		for num := range c.dids {
			puts = append(puts, kv{"did", num, ten})
		}
		for num, ir := range c.inbound {
			puts = append(puts, kv{"didroute", num, ir.TargetType + ":" + ir.Target})
		}
	}
	s.telecom.mu.Unlock()
	if err := s.syncRingGroups(ctx); err != nil {
		return 0, err
	}
	n := 0
	for _, p := range puts {
		if err := s.astdb.DBPut(ctx, p.fam, p.key, p.val); err != nil {
			return n, err
		}
		if p.fam == "did" {
			n++
		}
	}
	return n, nil
}

// earliestHotline trả số hotline gán sớm nhất của tenant, bỏ qua số skip.
func earliestHotline(c *telecomConfig, skip string) string {
	best := DID{}
	for _, d := range c.dids {
		if d.Kind == "hotline" && d.Number != skip && (best.Number == "" || d.CreatedAt.Before(best.CreatedAt)) {
			best = d
		}
	}
	return best.Number
}

// handleIntegrationNumbers: CRM đọc các số nhà vận hành đã nạp cho tenant (chỉ đọc).
// outbound = số hiện khi gọi ra (hotline gán sớm nhất), khớp hotline/<tenant> trong AstDB.
func (s *Server) handleIntegrationNumbers(w http.ResponseWriter, r *http.Request) {
	type item struct {
		Number   string    `json:"number"`
		Kind     string    `json:"kind"`
		Outbound bool      `json:"outbound"`
		Since    time.Time `json:"created_at"`
	}
	out := []item{}
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) {
		first := earliestHotline(c, "")
		for _, d := range c.dids {
			out = append(out, item{d.Number, d.Kind, d.Number == first, d.CreatedAt})
		}
	})
	sort.Slice(out, func(i, j int) bool { return out[i].Since.Before(out[j].Since) })
	writeJSON(w, http.StatusOK, map[string]any{"items": out})
}
