package repository

import (
	"sort"
	"strings"
	"sync"
	"time"
)

// Tenant là một khách hàng dùng chung tổng đài (mỗi tenant một domain SIP riêng).
type Tenant struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

// TenantStore lưu danh sách tenant; dữ liệu nghiệp vụ vẫn nằm ở các bảng có tenant_id.
type TenantStore interface {
	CreateTenant(t Tenant) error // ErrConflict nếu ID đã có
	ListTenants() []Tenant
}

type MemoryTenantStore struct {
	mu sync.Mutex
	m  map[string]Tenant
}

func NewMemoryTenantStore() *MemoryTenantStore {
	return &MemoryTenantStore{m: map[string]Tenant{"default": {ID: "default", Name: "Default Tenant"}}}
}

func (s *MemoryTenantStore) CreateTenant(t Tenant) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.m[t.ID]; ok {
		return ErrConflict
	}
	s.m[t.ID] = t
	return nil
}

func (s *MemoryTenantStore) ListTenants() []Tenant {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]Tenant, 0, len(s.m))
	for _, t := range s.m {
		out = append(out, t)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out
}

func (p *PostgresStore) CreateTenant(t Tenant) error {
	_, err := p.db.Exec(`INSERT INTO tenants (id, name) VALUES ($1, $2)`, t.ID, t.Name)
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		return ErrConflict
	}
	return err
}

func (p *PostgresStore) ListTenants() []Tenant {
	rows, err := p.db.Query(`SELECT id, name, created_at FROM tenants ORDER BY id`)
	if err != nil {
		return nil
	}
	defer rows.Close()
	var out []Tenant
	for rows.Next() {
		var t Tenant
		if rows.Scan(&t.ID, &t.Name, &t.CreatedAt) == nil {
			out = append(out, t)
		}
	}
	return out
}
