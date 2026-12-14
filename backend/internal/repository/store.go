package repository

import (
	"errors"
	"sort"
	"sync"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

var (
	ErrNotFound = errors.New("not found")
	ErrConflict = errors.New("conflict")
)

// Store là giao diện repository cho toàn bộ Core API (có thể thay bằng PostgresStore khi chạy production).
type Store interface {
	FindUserByEmail(email string) (domain.User, error)
	SaveUser(u domain.User) error
	// AgentExtension trả số máy nhánh được gán cho user (bảng agents), ErrNotFound nếu chưa gán.
	AgentExtension(tenantID, userID string) (string, error)

	ListExtensions(tenantID string) []domain.Extension
	CreateExtension(ext domain.Extension) error
	DeleteExtension(tenantID, id string) error

	ListQueues(tenantID string) []domain.Queue
	CreateQueue(q domain.Queue) error
	GetQueue(tenantID, id string) (domain.Queue, error)
	AddQueueMember(tenantID, queueID, ext string) error
	RemoveQueueMember(tenantID, queueID, ext string) error

	UpsertCallLog(c domain.CallLog) (bool, error)
	ListCallLogs(f domain.CallFilter) ([]domain.CallLog, int)
	GetCallLog(id string) (domain.CallLog, error)
}

type MemoryStore struct {
	mu         sync.RWMutex
	users      map[string]domain.User
	agentExt   map[string]string // tenantID/userID -> máy nhánh
	extensions map[string]domain.Extension
	queues     map[string]domain.Queue
	callsByID  map[string]domain.CallLog
	callsByLnk map[string]string
}

func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		users:      make(map[string]domain.User),
		agentExt:   make(map[string]string),
		extensions: make(map[string]domain.Extension),
		queues:     make(map[string]domain.Queue),
		callsByID:  make(map[string]domain.CallLog),
		callsByLnk: make(map[string]string),
	}
}

// SetAgentExtension gán máy nhánh cho user (dùng trong test và chế độ không có Postgres).
func (m *MemoryStore) SetAgentExtension(tenantID, userID, ext string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.agentExt[tenantID+"/"+userID] = ext
}

func (m *MemoryStore) AgentExtension(tenantID, userID string) (string, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	if ext, ok := m.agentExt[tenantID+"/"+userID]; ok {
		return ext, nil
	}
	return "", ErrNotFound
}

func (m *MemoryStore) SaveUser(u domain.User) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.users[u.Email] = u
	return nil
}

func (m *MemoryStore) FindUserByEmail(email string) (domain.User, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	u, ok := m.users[email]
	if !ok {
		return domain.User{}, ErrNotFound
	}
	return u, nil
}

func (m *MemoryStore) ListExtensions(tenantID string) []domain.Extension {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []domain.Extension
	for _, e := range m.extensions {
		if e.TenantID == tenantID {
			out = append(out, e)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Number < out[j].Number })
	return out
}

func (m *MemoryStore) CreateExtension(ext domain.Extension) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, e := range m.extensions {
		if e.TenantID == ext.TenantID && e.Number == ext.Number {
			return ErrConflict
		}
	}
	m.extensions[ext.ID] = ext
	return nil
}

func (m *MemoryStore) DeleteExtension(tenantID, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.extensions[id]
	if !ok || e.TenantID != tenantID {
		return ErrNotFound
	}
	delete(m.extensions, id)
	return nil
}

func (m *MemoryStore) ListQueues(tenantID string) []domain.Queue {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []domain.Queue
	for _, q := range m.queues {
		if q.TenantID == tenantID {
			out = append(out, q)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

func (m *MemoryStore) CreateQueue(q domain.Queue) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, existing := range m.queues {
		if existing.TenantID == q.TenantID && existing.Name == q.Name {
			return ErrConflict
		}
	}
	m.queues[q.ID] = q
	return nil
}

func (m *MemoryStore) GetQueue(tenantID, id string) (domain.Queue, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	q, ok := m.queues[id]
	if !ok || q.TenantID != tenantID {
		return domain.Queue{}, ErrNotFound
	}
	return q, nil
}

func (m *MemoryStore) AddQueueMember(tenantID, queueID, ext string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	q, ok := m.queues[queueID]
	if !ok || q.TenantID != tenantID {
		return ErrNotFound
	}
	for _, cur := range q.Members {
		if cur == ext {
			return nil
		}
	}
	q.Members = append(q.Members, ext)
	sort.Strings(q.Members)
	m.queues[queueID] = q
	return nil
}

func (m *MemoryStore) RemoveQueueMember(tenantID, queueID, ext string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	q, ok := m.queues[queueID]
	if !ok || q.TenantID != tenantID {
		return ErrNotFound
	}
	filtered := q.Members[:0]
	for _, cur := range q.Members {
		if cur != ext {
			filtered = append(filtered, cur)
		}
	}
	q.Members = filtered
	m.queues[queueID] = q
	return nil
}

// UpsertCallLog lưu CDR chống trùng theo linked_id. Trả về true nếu tạo mới, false nếu đã tồn tại.
func (m *MemoryStore) UpsertCallLog(c domain.CallLog) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, exists := m.callsByLnk[c.LinkedID]; exists {
		return false, nil
	}
	m.callsByLnk[c.LinkedID] = c.ID
	m.callsByID[c.ID] = c
	return true, nil
}

func (m *MemoryStore) ListCallLogs(f domain.CallFilter) ([]domain.CallLog, int) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var matched []domain.CallLog
	for _, c := range m.callsByID {
		if f.TenantID != "" && c.TenantID != f.TenantID {
			continue
		}
		if f.Caller != "" && c.Caller != f.Caller {
			continue
		}
		if f.Callee != "" && c.Callee != f.Callee {
			continue
		}
		if f.Disposition != "" && c.Disposition != f.Disposition {
			continue
		}
		if f.AgentID != "" && c.AgentID != f.AgentID {
			continue
		}
		matched = append(matched, c)
	}
	sort.Slice(matched, func(i, j int) bool { return matched[i].EndedAt.After(matched[j].EndedAt) })
	total := len(matched)
	page := f.Page
	if page < 1 {
		page = 1
	}
	size := f.PageSize
	if size < 1 {
		size = 20
	}
	start := (page - 1) * size
	if start >= total {
		return []domain.CallLog{}, total
	}
	end := start + size
	if end > total {
		end = total
	}
	return matched[start:end], total
}

func (m *MemoryStore) GetCallLog(id string) (domain.CallLog, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	c, ok := m.callsByID[id]
	if !ok {
		return domain.CallLog{}, ErrNotFound
	}
	return c, nil
}
