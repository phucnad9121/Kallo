package repository

import (
	"database/sql"
	"errors"
	"sync"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// PrivacyStore lưu bền vững cài đặt quyền riêng tư. Lỗi đọc phải được trả về, không được thay bằng
// mặc định: nơi gọi coi lỗi là "không được gửi dữ liệu ra ngoài".
type PrivacyStore interface {
	GetPrivacy(tenantID string) (domain.PrivacySettings, error) // chưa lưu thì trả DefaultPrivacy
	SavePrivacy(tenantID string, v domain.PrivacySettings) error
	ListPrivacy() (map[string]domain.PrivacySettings, error) // các tenant đã lưu cài đặt
}

// MemoryPrivacyStore dùng khi chạy không có Postgres (dev, test).
type MemoryPrivacyStore struct {
	mu   sync.RWMutex
	rows map[string]domain.PrivacySettings
}

func NewMemoryPrivacyStore() *MemoryPrivacyStore {
	return &MemoryPrivacyStore{rows: map[string]domain.PrivacySettings{}}
}

func (m *MemoryPrivacyStore) GetPrivacy(tenantID string) (domain.PrivacySettings, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	if v, ok := m.rows[tenantID]; ok {
		return v, nil
	}
	return domain.DefaultPrivacy(), nil
}

func (m *MemoryPrivacyStore) SavePrivacy(tenantID string, v domain.PrivacySettings) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.rows[tenantID] = v
	return nil
}

func (m *MemoryPrivacyStore) ListPrivacy() (map[string]domain.PrivacySettings, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make(map[string]domain.PrivacySettings, len(m.rows))
	for k, v := range m.rows {
		out[k] = v
	}
	return out, nil
}

func (p *PostgresStore) GetPrivacy(tenantID string) (domain.PrivacySettings, error) {
	var v domain.PrivacySettings
	err := p.db.QueryRow(`SELECT recording_notice, ai_enabled, redact_pii FROM tenant_privacy WHERE tenant_id=$1`, tenantID).
		Scan(&v.RecordingNotice, &v.AIEnabled, &v.RedactPII)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.DefaultPrivacy(), nil
	}
	return v, err
}

func (p *PostgresStore) SavePrivacy(tenantID string, v domain.PrivacySettings) error {
	_, err := p.db.Exec(`INSERT INTO tenant_privacy (tenant_id, recording_notice, ai_enabled, redact_pii) VALUES ($1,$2,$3,$4)
		ON CONFLICT (tenant_id) DO UPDATE SET recording_notice = EXCLUDED.recording_notice,
		  ai_enabled = EXCLUDED.ai_enabled, redact_pii = EXCLUDED.redact_pii, updated_at = NOW()`,
		tenantID, v.RecordingNotice, v.AIEnabled, v.RedactPII)
	return err
}

func (p *PostgresStore) ListPrivacy() (map[string]domain.PrivacySettings, error) {
	rows, err := p.db.Query(`SELECT tenant_id, recording_notice, ai_enabled, redact_pii FROM tenant_privacy`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]domain.PrivacySettings{}
	for rows.Next() {
		var id string
		var v domain.PrivacySettings
		if err := rows.Scan(&id, &v.RecordingNotice, &v.AIEnabled, &v.RedactPII); err != nil {
			return nil, err
		}
		out[id] = v
	}
	return out, rows.Err()
}
