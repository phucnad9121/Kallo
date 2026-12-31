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
	Source    string    `json:"source"` // SourceCRM hoặc SourceManual
	CreatedAt time.Time `json:"created_at"`
}

// Nguồn tạo tenant. Chỉ tenant SourceCRM mới chắc chắn khớp mã với một workspace CRM.
const (
	SourceCRM    = "crm"
	SourceManual = "manual"
)

// TenantStore lưu danh sách tenant; dữ liệu nghiệp vụ vẫn nằm ở các bảng có tenant_id.
type TenantStore interface {
	CreateTenant(t Tenant) error // ErrConflict nếu ID đã có
	ListTenants() []Tenant
	DeleteTenant(id string) error // ErrNotFound nếu không có; xoá luôn mọi dữ liệu của tenant
	MarkCRM(id string) error      // đánh dấu tenant đã được CRM dùng; ErrNotFound nếu không có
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
	if t.Source == "" {
		t.Source = SourceManual
	}
	s.m[t.ID] = t
	return nil
}

func (s *MemoryTenantStore) MarkCRM(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	t, ok := s.m[id]
	if !ok {
		return ErrNotFound
	}
	t.Source = SourceCRM
	s.m[id] = t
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

func (s *MemoryTenantStore) DeleteTenant(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.m[id]; !ok {
		return ErrNotFound
	}
	delete(s.m, id)
	return nil
}

// tenantTables: mọi bảng có tenant_id, bảng con đứng trước bảng cha để không vướng khoá ngoại.
// Thêm bảng mới có tenant_id thì phải thêm vào đây, nếu không xoá tenant sẽ lỗi khoá ngoại.
var tenantTables = []string{
	"ai_jobs", "ai_transcript_parts", "ai_personal_values", "ai_usage", "ai_analyses", "ai_profiles", "ai_settings",
	"call_ai_insights", "customer_notes", "callback_done", "customers",
	"campaign_contacts", "campaigns", "video_calls", "call_logs",
	"webhook_deliveries", "webhook_endpoints", "api_keys",
	"queue_members", "queues", "agents", "extensions", "blacklist",
	"pbx_config", "tenant_privacy", "users",
}

// DeleteTenant xoá tenant cùng toàn bộ dữ liệu trong một transaction: lỗi giữa chừng thì không mất gì.
func (p *PostgresStore) DeleteTenant(id string) error {
	tx, err := p.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, t := range tenantTables {
		if _, err := tx.Exec(`DELETE FROM `+t+` WHERE tenant_id = $1`, id); err != nil {
			return err
		}
	}
	res, err := tx.Exec(`DELETE FROM tenants WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return tx.Commit()
}

func (p *PostgresStore) CreateTenant(t Tenant) error {
	if t.Source == "" {
		t.Source = SourceManual
	}
	_, err := p.db.Exec(`INSERT INTO tenants (id, name, source) VALUES ($1, $2, $3)`, t.ID, t.Name, t.Source)
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		return ErrConflict
	}
	return err
}

func (p *PostgresStore) ListTenants() []Tenant {
	rows, err := p.db.Query(`SELECT id, name, source, created_at FROM tenants ORDER BY id`)
	if err != nil {
		return nil
	}
	defer rows.Close()
	var out []Tenant
	for rows.Next() {
		var t Tenant
		if rows.Scan(&t.ID, &t.Name, &t.Source, &t.CreatedAt) == nil {
			out = append(out, t)
		}
	}
	return out
}

func (p *PostgresStore) MarkCRM(id string) error {
	res, err := p.db.Exec(`UPDATE tenants SET source = $2 WHERE id = $1`, id, SourceCRM)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}
