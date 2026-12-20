package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

// BlacklistSyncer đồng bộ danh sách chặn số sang AstDB trên Asterisk.
type BlacklistSyncer interface {
	DBPut(ctx context.Context, family, key, val string) error
	DBDel(ctx context.Context, family, key string) error
}

// BlacklistEntry biểu diễn một số điện thoại bị chặn.
type BlacklistEntry struct {
	Number    string    `json:"number"`
	Reason    string    `json:"reason"`
	CreatedAt time.Time `json:"created_at"`
}

type blacklistStore struct {
	mu    sync.RWMutex
	items map[string]map[string]BlacklistEntry
}

func newBlacklistStore() *blacklistStore {
	return &blacklistStore{items: make(map[string]map[string]BlacklistEntry)}
}

func (b *blacklistStore) list(tenantID string) []BlacklistEntry {
	b.mu.RLock()
	defer b.mu.RUnlock()
	m := b.items[tenantID]
	out := make([]BlacklistEntry, 0, len(m))
	for _, v := range m {
		out = append(out, v)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.After(out[j].CreatedAt) })
	return out
}

func (b *blacklistStore) add(tenantID string, e BlacklistEntry) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.items[tenantID] == nil {
		b.items[tenantID] = make(map[string]BlacklistEntry)
	}
	b.items[tenantID][e.Number] = e
}

func (b *blacklistStore) remove(tenantID, number string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.items[tenantID] != nil {
		delete(b.items[tenantID], number)
	}
}

func WithBlacklistSyncer(bs BlacklistSyncer) Option {
	return func(s *Server) { s.blSyncer = bs }
}

func (s *Server) registerBlacklistRoutes() {
	s.mux.HandleFunc("GET /api/v1/blacklist", s.requireAuth([]string{"admin", "supervisor"}, s.handleListBlacklist))
	s.mux.HandleFunc("POST /api/v1/blacklist", s.requireAuth([]string{"admin", "supervisor"}, s.handleAddBlacklist))
	s.mux.HandleFunc("DELETE /api/v1/blacklist/{number}", s.requireAuth([]string{"admin", "supervisor"}, s.handleDeleteBlacklist))
}

func (s *Server) handleListBlacklist(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	writeJSON(w, http.StatusOK, s.blStore.list(c.TenantID))
}

func (s *Server) handleAddBlacklist(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	var req struct {
		Number string `json:"number"`
		Reason string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	num := strings.TrimSpace(req.Number)
	if num == "" {
		writeError(w, http.StatusBadRequest, "number is required")
		return
	}
	entry := BlacklistEntry{
		Number:    num,
		Reason:    strings.TrimSpace(req.Reason),
		CreatedAt: time.Now().UTC(),
	}
	if entry.Reason == "" {
		entry.Reason = "Chặn thủ công"
	}
	s.blStore.add(c.TenantID, entry)
	if s.blSyncer != nil {
		_ = s.blSyncer.DBPut(r.Context(), "blacklist/"+claimsFrom(r).TenantID, num, entry.Reason)
	}
	writeJSON(w, http.StatusCreated, entry)
}

func (s *Server) handleDeleteBlacklist(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	num := strings.TrimSpace(r.PathValue("number"))
	if num == "" {
		writeError(w, http.StatusBadRequest, "number is required")
		return
	}
	s.blStore.remove(c.TenantID, num)
	if s.blSyncer != nil {
		_ = s.blSyncer.DBDel(r.Context(), "blacklist/"+claimsFrom(r).TenantID, num)
	}
	w.WriteHeader(http.StatusNoContent)
}
