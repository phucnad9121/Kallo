package repository

import "github.com/phucnad9121/kallo/backend/internal/domain"

// BlacklistStore lưu bền vững danh sách chặn số; httpapi giữ bản đọc nhanh trong bộ nhớ.
type BlacklistStore interface {
	SaveBlacklist(e domain.BlacklistEntry) error
	DeleteBlacklist(tenantID, number string) error
	LoadBlacklist() ([]domain.BlacklistEntry, error) // mọi tenant
}

func (p *PostgresStore) SaveBlacklist(e domain.BlacklistEntry) error {
	_, err := p.db.Exec(`INSERT INTO blacklist (tenant_id, number, reason, created_at) VALUES ($1,$2,$3,$4)
		ON CONFLICT (tenant_id, number) DO UPDATE SET reason = EXCLUDED.reason, created_at = EXCLUDED.created_at`,
		e.TenantID, e.Number, e.Reason, e.CreatedAt)
	return err
}

func (p *PostgresStore) DeleteBlacklist(tenantID, number string) error {
	_, err := p.db.Exec(`DELETE FROM blacklist WHERE tenant_id=$1 AND number=$2`, tenantID, number)
	return err
}

func (p *PostgresStore) LoadBlacklist() ([]domain.BlacklistEntry, error) {
	rows, err := p.db.Query(`SELECT tenant_id, number, reason, created_at FROM blacklist`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.BlacklistEntry
	for rows.Next() {
		var e domain.BlacklistEntry
		if err := rows.Scan(&e.TenantID, &e.Number, &e.Reason, &e.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}
