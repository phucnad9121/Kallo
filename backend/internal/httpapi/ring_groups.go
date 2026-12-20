package httpapi

import (
	"context"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Ring group: một số nội bộ 7XX đổ chuông nhiều máy nhánh (cùng lúc hoặc lần lượt).
// Lưu cùng cấu hình viễn thông (pbx_config) và ghi AstDB rg/<tenant>/<số> cho [ringgroup].

type RingGroup struct {
	Number      string    `json:"number"` // 700-799
	Name        string    `json:"name"`
	Strategy    string    `json:"strategy"` // ringall | hunt
	RingTimeout int       `json:"ring_timeout"`
	Members     []string  `json:"members"`
	CreatedAt   time.Time `json:"created_at"`
}

var reRingGroup = regexp.MustCompile(`^7[0-9]{2}$`)

func (s *Server) registerRingGroupRoutes() {
	read := []string{"admin", "supervisor", roleIntegration}
	write := []string{"admin", roleIntegration}
	s.mux.HandleFunc("GET /api/v1/pbx/ring-groups", s.requireAuth(read, s.handleListRingGroups))
	s.mux.HandleFunc("PUT /api/v1/pbx/ring-groups/{number}", s.requireAuth(write, s.handlePutRingGroup))
	s.mux.HandleFunc("DELETE /api/v1/pbx/ring-groups/{number}", s.requireAuth(write, s.handleDeleteRingGroup))
}

func (s *Server) handleListRingGroups(w http.ResponseWriter, r *http.Request) {
	var out []RingGroup
	s.telecom.with(claimsFrom(r).TenantID, func(c *telecomConfig) { out = sortedValues(c.ringGroups) })
	writeJSON(w, http.StatusOK, nonNil(out))
}

func rgAstDBValue(g RingGroup) string {
	return g.Strategy + "|" + strconv.Itoa(g.RingTimeout) + "|" + strings.Join(g.Members, "-")
}

// handlePutRingGroup tạo hoặc thay toàn bộ ring group theo số.
func (s *Server) handlePutRingGroup(w http.ResponseWriter, r *http.Request) {
	tenant := claimsFrom(r).TenantID
	var g RingGroup
	if !decode(w, r, &g) {
		return
	}
	g.Number = r.PathValue("number")
	g.Name = strings.TrimSpace(g.Name)
	if g.Strategy == "" {
		g.Strategy = "ringall"
	}
	if g.RingTimeout == 0 {
		g.RingTimeout = 25
	}
	switch {
	case !reRingGroup.MatchString(g.Number):
		writeError(w, http.StatusBadRequest, "number must be 700-799")
		return
	case g.Strategy != "ringall" && g.Strategy != "hunt":
		writeError(w, http.StatusBadRequest, "strategy must be ringall or hunt")
		return
	case g.RingTimeout < 5 || g.RingTimeout > 120:
		writeError(w, http.StatusBadRequest, "ring_timeout must be 5-120 seconds")
		return
	case len(g.Members) == 0 || len(g.Members) > 32:
		writeError(w, http.StatusBadRequest, "members must have 1-32 extensions")
		return
	}
	known := map[string]bool{}
	for _, e := range s.store.ListExtensions(tenant) {
		known[e.Number] = true
	}
	seen := map[string]bool{}
	for _, m := range g.Members {
		if !known[m] {
			writeError(w, http.StatusBadRequest, "extension "+m+" not found")
			return
		}
		if seen[m] {
			writeError(w, http.StatusBadRequest, "duplicate member "+m)
			return
		}
		seen[m] = true
	}
	status := http.StatusOK
	if err := s.telecom.update(tenant, func(c *telecomConfig) {
		if old, ok := c.ringGroups[g.Number]; ok {
			g.CreatedAt = old.CreatedAt
		} else {
			g.CreatedAt, status = time.Now().UTC(), http.StatusCreated
		}
		c.ringGroups[g.Number] = g
	}); err != nil {
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if s.astdb != nil {
		if err := s.astdb.DBPut(r.Context(), "rg/"+tenant, g.Number, rgAstDBValue(g)); err != nil {
			s.logger.Warn("astdb ring group put failed", "number", g.Number, "error", err)
		}
	}
	writeJSON(w, status, g)
}

func (s *Server) handleDeleteRingGroup(w http.ResponseWriter, r *http.Request) {
	tenant, num := claimsFrom(r).TenantID, r.PathValue("number")
	inUse := false
	if err := s.telecom.update(tenant, func(c *telecomConfig) {
		for _, ir := range c.inbound {
			inUse = inUse || (ir.TargetType == "ringgroup" && ir.Target == num)
		}
		if !inUse {
			delete(c.ringGroups, num)
		}
	}); err != nil {
		writeError(w, http.StatusInternalServerError, "save pbx config failed")
		return
	}
	if inUse {
		writeError(w, http.StatusConflict, "ring group is used by an inbound route")
		return
	}
	if s.astdb != nil {
		_ = s.astdb.DBDel(r.Context(), "rg/"+tenant, num)
	}
	w.WriteHeader(http.StatusNoContent)
}

// syncRingGroups đẩy lại mọi ring group vào AstDB (gọi trong LoadTelecom).
func (s *Server) syncRingGroups(ctx context.Context) error {
	type kv struct{ fam, key, val string }
	var puts []kv
	s.telecom.mu.Lock()
	for ten, c := range s.telecom.byTen {
		for _, g := range c.ringGroups {
			puts = append(puts, kv{"rg/" + ten, g.Number, rgAstDBValue(g)})
		}
	}
	s.telecom.mu.Unlock()
	for _, p := range puts {
		if err := s.astdb.DBPut(ctx, p.fam, p.key, p.val); err != nil {
			return err
		}
	}
	return nil
}
