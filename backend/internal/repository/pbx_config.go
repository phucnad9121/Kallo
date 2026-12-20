package repository

import "sync"

// PBXConfigStore lưu cấu hình viễn thông của từng tenant dưới dạng JSON (httpapi quản lý cấu trúc).
type PBXConfigStore interface {
	SavePBXConfig(tenantID string, data []byte) error
	LoadPBXConfigs() (map[string][]byte, error)
}

type MemoryPBXConfigStore struct {
	mu sync.Mutex
	m  map[string][]byte
}

func NewMemoryPBXConfigStore() *MemoryPBXConfigStore {
	return &MemoryPBXConfigStore{m: map[string][]byte{}}
}

func (s *MemoryPBXConfigStore) SavePBXConfig(tenantID string, data []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.m[tenantID] = append([]byte(nil), data...)
	return nil
}

func (s *MemoryPBXConfigStore) LoadPBXConfigs() (map[string][]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make(map[string][]byte, len(s.m))
	for k, v := range s.m {
		out[k] = append([]byte(nil), v...)
	}
	return out, nil
}

func (p *PostgresStore) SavePBXConfig(tenantID string, data []byte) error {
	_, err := p.db.Exec(`INSERT INTO pbx_config (tenant_id, data) VALUES ($1, $2::jsonb)
		ON CONFLICT (tenant_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`, tenantID, string(data))
	return err
}

func (p *PostgresStore) LoadPBXConfigs() (map[string][]byte, error) {
	rows, err := p.db.Query(`SELECT tenant_id, data::text FROM pbx_config`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string][]byte{}
	for rows.Next() {
		var t, d string
		if err := rows.Scan(&t, &d); err != nil {
			return nil, err
		}
		out[t] = []byte(d)
	}
	return out, rows.Err()
}
