package repository

import (
	"database/sql"
	"errors"
	"slices"
	"sync"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

var (
	ErrCustomerExists   = errors.New("customer phone already exists")
	ErrCustomerNotFound = errors.New("customer not found")
)

// CustomerStore lưu danh bạ khách, ghi chú chăm sóc và cuộc nhỡ đã gọi lại của từng tenant.
type CustomerStore interface {
	ListCustomers(tenantID string) ([]domain.Customer, error) // mới thêm đứng trước, kèm ghi chú
	CreateCustomer(c domain.Customer) error
	DeleteCustomer(tenantID, id string) error
	AddCustomerNote(tenantID, customerID string, n domain.CustomerNote) error
	SaveCallbackDone(tenantID, callID string, d domain.CallbackDone) error
	ListCallbackDone(tenantID string, callIDs []string) (map[string]domain.CallbackDone, error)
}

// MemoryCustomerStore dùng khi không có Postgres và trong test.
type MemoryCustomerStore struct {
	mu   sync.Mutex
	rows []domain.Customer
	done map[string]domain.CallbackDone
}

func NewMemoryCustomerStore() *MemoryCustomerStore {
	return &MemoryCustomerStore{done: map[string]domain.CallbackDone{}}
}

func (m *MemoryCustomerStore) find(tenantID, id string) int {
	return slices.IndexFunc(m.rows, func(c domain.Customer) bool { return c.TenantID == tenantID && c.ID == id })
}

func (m *MemoryCustomerStore) ListCustomers(tenantID string) ([]domain.Customer, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []domain.Customer{}
	for _, c := range m.rows {
		if c.TenantID == tenantID {
			c.Notes = append([]domain.CustomerNote{}, c.Notes...)
			out = append(out, c)
		}
	}
	return out, nil
}

func (m *MemoryCustomerStore) CreateCustomer(c domain.Customer) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, x := range m.rows {
		if x.TenantID == c.TenantID && x.Phone == c.Phone {
			return ErrCustomerExists
		}
	}
	m.rows = slices.Insert(m.rows, 0, c)
	return nil
}

func (m *MemoryCustomerStore) DeleteCustomer(tenantID, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	i := m.find(tenantID, id)
	if i < 0 {
		return ErrCustomerNotFound
	}
	m.rows = slices.Delete(m.rows, i, i+1)
	return nil
}

func (m *MemoryCustomerStore) AddCustomerNote(tenantID, customerID string, n domain.CustomerNote) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	i := m.find(tenantID, customerID)
	if i < 0 {
		return ErrCustomerNotFound
	}
	m.rows[i].Notes = slices.Insert(m.rows[i].Notes, 0, n)
	return nil
}

func (m *MemoryCustomerStore) SaveCallbackDone(tenantID, callID string, d domain.CallbackDone) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.done[tenantID+":"+callID] = d
	return nil
}

func (m *MemoryCustomerStore) ListCallbackDone(tenantID string, callIDs []string) (map[string]domain.CallbackDone, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := map[string]domain.CallbackDone{}
	for _, id := range callIDs {
		if d, ok := m.done[tenantID+":"+id]; ok {
			out[id] = d
		}
	}
	return out, nil
}

// affected trả none khi câu lệnh không đụng dòng nào.
func affected(res sql.Result, err, none error) error {
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return errors.Join(err, none)
	}
	return nil
}

func (p *PostgresStore) ListCustomers(tenantID string) ([]domain.Customer, error) {
	rows, err := p.db.Query(`SELECT id, tenant_id, phone, name, company, email, tier, created_at
		FROM customers WHERE tenant_id=$1 ORDER BY created_at DESC, id`, tenantID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Customer{}
	at := map[string]int{}
	for rows.Next() {
		c := domain.Customer{Notes: []domain.CustomerNote{}}
		if err := rows.Scan(&c.ID, &c.TenantID, &c.Phone, &c.Name, &c.Company, &c.Email, &c.Tier, &c.CreatedAt); err != nil {
			return nil, err
		}
		at[c.ID] = len(out)
		out = append(out, c)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	notes, err := p.db.Query(`SELECT customer_id, id, body, created_by, created_at
		FROM customer_notes WHERE tenant_id=$1 ORDER BY created_at DESC, id`, tenantID)
	if err != nil {
		return nil, err
	}
	defer notes.Close()
	for notes.Next() {
		var customerID string
		var n domain.CustomerNote
		if err := notes.Scan(&customerID, &n.ID, &n.Text, &n.CreatedBy, &n.CreatedAt); err != nil {
			return nil, err
		}
		if i, ok := at[customerID]; ok {
			out[i].Notes = append(out[i].Notes, n)
		}
	}
	return out, notes.Err()
}

func (p *PostgresStore) CreateCustomer(c domain.Customer) error {
	res, err := p.db.Exec(`INSERT INTO customers (id, tenant_id, phone, name, company, email, tier, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (tenant_id, phone) DO NOTHING`,
		c.ID, c.TenantID, c.Phone, c.Name, c.Company, c.Email, c.Tier, c.CreatedAt)
	return affected(res, err, ErrCustomerExists)
}

func (p *PostgresStore) DeleteCustomer(tenantID, id string) error {
	res, err := p.db.Exec(`DELETE FROM customers WHERE tenant_id=$1 AND id=$2`, tenantID, id)
	return affected(res, err, ErrCustomerNotFound)
}

func (p *PostgresStore) AddCustomerNote(tenantID, customerID string, n domain.CustomerNote) error {
	res, err := p.db.Exec(`INSERT INTO customer_notes (id, tenant_id, customer_id, body, created_by, created_at)
		SELECT $1, tenant_id, id, $2, $3, $4 FROM customers WHERE tenant_id=$5 AND id=$6`,
		n.ID, n.Text, n.CreatedBy, n.CreatedAt, tenantID, customerID)
	return affected(res, err, ErrCustomerNotFound)
}

func (p *PostgresStore) SaveCallbackDone(tenantID, callID string, d domain.CallbackDone) error {
	_, err := p.db.Exec(`INSERT INTO callback_done (tenant_id, call_id, done_by, done_at) VALUES ($1,$2,$3,$4)
		ON CONFLICT (tenant_id, call_id) DO UPDATE SET done_by = EXCLUDED.done_by, done_at = EXCLUDED.done_at`,
		tenantID, callID, d.By, d.At)
	return err
}

func (p *PostgresStore) ListCallbackDone(tenantID string, callIDs []string) (map[string]domain.CallbackDone, error) {
	rows, err := p.db.Query(`SELECT call_id, done_by, done_at FROM callback_done
		WHERE tenant_id=$1 AND call_id = ANY($2)`, tenantID, callIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]domain.CallbackDone{}
	for rows.Next() {
		var id string
		var d domain.CallbackDone
		if err := rows.Scan(&id, &d.By, &d.At); err != nil {
			return nil, err
		}
		out[id] = d
	}
	return out, rows.Err()
}
