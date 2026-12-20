package repository

import (
	"database/sql"
	"errors"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// IntegrationStore lưu API key và webhook cho hệ thống ngoài (CRM).
type IntegrationStore interface {
	CreateAPIKey(k domain.APIKey) error
	ListAPIKeys(tenantID string) []domain.APIKey
	DeleteAPIKey(tenantID, id string) error
	// FindAPIKeyByHash trả khóa theo SHA-256 và ghi nhận lần dùng gần nhất.
	FindAPIKeyByHash(hash string) (domain.APIKey, error)

	SaveWebhook(w domain.WebhookEndpoint) error // tạo mới hoặc ghi đè theo ID
	ListWebhooks(tenantID string) []domain.WebhookEndpoint
	GetWebhook(tenantID, id string) (domain.WebhookEndpoint, error)
	DeleteWebhook(tenantID, id string) error
}

// MemoryIntegrationStore dùng cho test và chế độ chạy không có Postgres.
type MemoryIntegrationStore struct {
	mu       sync.Mutex
	keys     map[string]domain.APIKey
	webhooks map[string]domain.WebhookEndpoint
}

func NewMemoryIntegrationStore() *MemoryIntegrationStore {
	return &MemoryIntegrationStore{keys: map[string]domain.APIKey{}, webhooks: map[string]domain.WebhookEndpoint{}}
}

func (m *MemoryIntegrationStore) CreateAPIKey(k domain.APIKey) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.keys[k.ID] = k
	return nil
}

func (m *MemoryIntegrationStore) ListAPIKeys(tenantID string) []domain.APIKey {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []domain.APIKey
	for _, k := range m.keys {
		if k.TenantID == tenantID {
			out = append(out, k)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.Before(out[j].CreatedAt) })
	return out
}

func (m *MemoryIntegrationStore) DeleteAPIKey(tenantID, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if k, ok := m.keys[id]; !ok || k.TenantID != tenantID {
		return ErrNotFound
	}
	delete(m.keys, id)
	return nil
}

func (m *MemoryIntegrationStore) FindAPIKeyByHash(hash string) (domain.APIKey, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for id, k := range m.keys {
		if k.Hash == hash {
			now := time.Now().UTC()
			k.LastUsedAt = &now
			m.keys[id] = k
			return k, nil
		}
	}
	return domain.APIKey{}, ErrNotFound
}

func (m *MemoryIntegrationStore) SaveWebhook(w domain.WebhookEndpoint) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.webhooks[w.ID] = w
	return nil
}

func (m *MemoryIntegrationStore) ListWebhooks(tenantID string) []domain.WebhookEndpoint {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []domain.WebhookEndpoint
	for _, w := range m.webhooks {
		if w.TenantID == tenantID {
			out = append(out, w)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.Before(out[j].CreatedAt) })
	return out
}

func (m *MemoryIntegrationStore) GetWebhook(tenantID, id string) (domain.WebhookEndpoint, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	w, ok := m.webhooks[id]
	if !ok || w.TenantID != tenantID {
		return domain.WebhookEndpoint{}, ErrNotFound
	}
	return w, nil
}

func (m *MemoryIntegrationStore) DeleteWebhook(tenantID, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if w, ok := m.webhooks[id]; !ok || w.TenantID != tenantID {
		return ErrNotFound
	}
	delete(m.webhooks, id)
	return nil
}

// ---------------------------------------------------------------- Postgres

func (p *PostgresStore) CreateAPIKey(k domain.APIKey) error {
	_, err := p.db.Exec(`INSERT INTO api_keys (id, tenant_id, name, prefix, key_hash, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
		k.ID, k.TenantID, k.Name, k.Prefix, k.Hash, k.CreatedAt)
	return err
}

func (p *PostgresStore) ListAPIKeys(tenantID string) []domain.APIKey {
	rows, err := p.db.Query(`SELECT id, tenant_id, name, prefix, created_at, last_used_at FROM api_keys WHERE tenant_id=$1 ORDER BY created_at`, tenantID)
	if err != nil {
		return nil
	}
	defer rows.Close()
	var out []domain.APIKey
	for rows.Next() {
		var k domain.APIKey
		var used sql.NullTime
		if rows.Scan(&k.ID, &k.TenantID, &k.Name, &k.Prefix, &k.CreatedAt, &used) == nil {
			if used.Valid {
				k.LastUsedAt = &used.Time
			}
			out = append(out, k)
		}
	}
	return out
}

func (p *PostgresStore) DeleteAPIKey(tenantID, id string) error {
	return affectedOrNotFound(p.db.Exec(`DELETE FROM api_keys WHERE tenant_id=$1 AND id=$2`, tenantID, id))
}

func (p *PostgresStore) FindAPIKeyByHash(hash string) (domain.APIKey, error) {
	var k domain.APIKey
	err := p.db.QueryRow(`UPDATE api_keys SET last_used_at=NOW() WHERE key_hash=$1
		RETURNING id, tenant_id, name, prefix, created_at, last_used_at`, hash).
		Scan(&k.ID, &k.TenantID, &k.Name, &k.Prefix, &k.CreatedAt, &k.LastUsedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return k, ErrNotFound
	}
	return k, err
}

func (p *PostgresStore) SaveWebhook(w domain.WebhookEndpoint) error {
	_, err := p.db.Exec(`INSERT INTO webhook_endpoints (id, tenant_id, url, events, secret, prev_secret, prev_expires_at, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
		ON CONFLICT (id) DO UPDATE SET url=EXCLUDED.url, events=EXCLUDED.events, secret=EXCLUDED.secret,
		  prev_secret=EXCLUDED.prev_secret, prev_expires_at=EXCLUDED.prev_expires_at`,
		w.ID, w.TenantID, w.URL, strings.Join(w.Events, ","), w.Secret, w.PrevSecret, prevExpiry(w.PrevExpiresAt), w.CreatedAt)
	return err
}

func prevExpiry(t time.Time) time.Time {
	if t.IsZero() {
		return time.Unix(0, 0).UTC()
	}
	return t
}

const webhookCols = `id, tenant_id, url, events, secret, prev_secret, prev_expires_at, created_at`

func scanWebhook(sc interface{ Scan(...any) error }) (domain.WebhookEndpoint, error) {
	var w domain.WebhookEndpoint
	var events string
	err := sc.Scan(&w.ID, &w.TenantID, &w.URL, &events, &w.Secret, &w.PrevSecret, &w.PrevExpiresAt, &w.CreatedAt)
	if events != "" {
		w.Events = strings.Split(events, ",")
	}
	return w, err
}

func (p *PostgresStore) ListWebhooks(tenantID string) []domain.WebhookEndpoint {
	rows, err := p.db.Query(`SELECT `+webhookCols+` FROM webhook_endpoints WHERE tenant_id=$1 ORDER BY created_at`, tenantID)
	if err != nil {
		return nil
	}
	defer rows.Close()
	var out []domain.WebhookEndpoint
	for rows.Next() {
		if w, err := scanWebhook(rows); err == nil {
			out = append(out, w)
		}
	}
	return out
}

func (p *PostgresStore) GetWebhook(tenantID, id string) (domain.WebhookEndpoint, error) {
	w, err := scanWebhook(p.db.QueryRow(`SELECT `+webhookCols+` FROM webhook_endpoints WHERE tenant_id=$1 AND id=$2`, tenantID, id))
	if errors.Is(err, sql.ErrNoRows) {
		return w, ErrNotFound
	}
	return w, err
}

func (p *PostgresStore) DeleteWebhook(tenantID, id string) error {
	return affectedOrNotFound(p.db.Exec(`DELETE FROM webhook_endpoints WHERE tenant_id=$1 AND id=$2`, tenantID, id))
}

func affectedOrNotFound(res sql.Result, err error) error {
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}
