package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

// BlacklistSyncer đồng bộ danh sách chặn số sang AstDB trên Asterisk.
type BlacklistSyncer interface {
	DBPut(ctx context.Context, family, key, val string) error
	DBDel(ctx context.Context, family, key string) error
}

// BlacklistEntry biểu diễn một số điện thoại bị chặn.
type BlacklistEntry = domain.BlacklistEntry

var (
	reBlockNumber = regexp.MustCompile(`^\d{2,15}$`)
	reBlockVN     = regexp.MustCompile(`^84\d{9,10}$`)
	stripPhone    = strings.NewReplacer(" ", "", ".", "", "-", "", "(", "", ")", "")
)

// blockNumber đưa số về dạng dialplan so khớp: chỉ chữ số, đầu 84/+84 đổi thành 0.
func blockNumber(raw string) (string, bool) {
	n := strings.TrimPrefix(stripPhone.Replace(strings.TrimSpace(raw)), "+")
	if reBlockVN.MatchString(n) {
		n = "0" + n[2:]
	}
	return n, reBlockNumber.MatchString(n)
}

// blacklistStore giữ bản đọc nhanh trong bộ nhớ; db (nếu có) là nguồn bền vững, ghi trước rồi mới cập nhật.
type blacklistStore struct {
	db    repository.BlacklistStore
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

func (b *blacklistStore) add(e BlacklistEntry) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.db != nil {
		if err := b.db.SaveBlacklist(e); err != nil {
			return err
		}
	}
	b.put(e)
	return nil
}

func (b *blacklistStore) put(e BlacklistEntry) {
	if b.items[e.TenantID] == nil {
		b.items[e.TenantID] = make(map[string]BlacklistEntry)
	}
	b.items[e.TenantID][e.Number] = e
}

func (b *blacklistStore) remove(tenantID, number string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.db != nil {
		if err := b.db.DeleteBlacklist(tenantID, number); err != nil {
			return err
		}
	}
	delete(b.items[tenantID], number)
	return nil
}

func (b *blacklistStore) all() []BlacklistEntry {
	b.mu.RLock()
	defer b.mu.RUnlock()
	var out []BlacklistEntry
	for _, m := range b.items {
		for _, e := range m {
			out = append(out, e)
		}
	}
	return out
}

// WithBlacklistStore lưu danh sách chặn vào DB (gọi LoadBlacklist sau NewServer để nạp lại).
func WithBlacklistStore(db repository.BlacklistStore) Option {
	return func(s *Server) { s.blStore.db = db }
}

// LoadBlacklist nạp danh sách chặn đã lưu, trả số lượng.
func (s *Server) LoadBlacklist() (int, error) {
	if s.blStore.db == nil {
		return 0, nil
	}
	list, err := s.blStore.db.LoadBlacklist()
	if err != nil {
		return 0, err
	}
	s.blStore.mu.Lock()
	defer s.blStore.mu.Unlock()
	for _, e := range list {
		s.blStore.put(e)
	}
	return len(list), nil
}

// SyncBlacklist đẩy lại mọi số bị chặn vào AstDB. Gọi khi khởi động và mỗi lần AMI nối lại, vì AstDB
// mất khi container Asterisk được tạo lại.
func (s *Server) SyncBlacklist(ctx context.Context) error {
	if s.blSyncer == nil {
		return nil
	}
	for _, e := range s.blStore.all() {
		if err := s.blSyncer.DBPut(ctx, "blacklist/"+e.TenantID, e.Number, e.Reason); err != nil {
			return err
		}
	}
	return nil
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
	num, ok := blockNumber(req.Number)
	if !ok {
		writeError(w, http.StatusBadRequest, "number must have 2-15 digits")
		return
	}
	entry := BlacklistEntry{
		TenantID:  c.TenantID,
		Number:    num,
		Reason:    strings.TrimSpace(req.Reason),
		CreatedAt: time.Now().UTC(),
	}
	if entry.Reason == "" {
		entry.Reason = "Chặn thủ công"
	}
	if err := s.blStore.add(entry); err != nil {
		s.logger.Error("save blacklist failed", "error", err)
		writeError(w, http.StatusInternalServerError, "save blacklist failed")
		return
	}
	if s.blSyncer != nil {
		if err := s.blSyncer.DBPut(r.Context(), "blacklist/"+c.TenantID, num, entry.Reason); err != nil {
			// Đã lưu DB: SyncBlacklist sẽ đẩy lại khi AMI nối lại.
			s.logger.Warn("sync blacklist to asterisk failed", "error", err)
		}
	}
	writeJSON(w, http.StatusCreated, entry)
}

func (s *Server) handleDeleteBlacklist(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	num, ok := blockNumber(r.PathValue("number"))
	if !ok {
		writeError(w, http.StatusBadRequest, "number must have 2-15 digits")
		return
	}
	// Gỡ ở Asterisk trước: nếu lỗi thì số vẫn còn trong danh sách để thử lại, không bị chặn ngầm.
	if s.blSyncer != nil {
		if err := s.blSyncer.DBDel(r.Context(), "blacklist/"+c.TenantID, num); err != nil {
			writeError(w, http.StatusBadGateway, "sync blacklist to asterisk failed")
			return
		}
	}
	if err := s.blStore.remove(c.TenantID, num); err != nil {
		s.logger.Error("delete blacklist failed", "error", err)
		writeError(w, http.StatusInternalServerError, "delete blacklist failed")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
