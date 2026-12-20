package webhook

import (
	"database/sql"

)

// PGDeliveryStore lưu hàng đợi gửi vào bảng webhook_deliveries.
type PGDeliveryStore struct{ DB *sql.DB }

// SaveDelivery ghi (hoặc cập nhật) một lần gửi webhook.
func (p PGDeliveryStore) SaveDelivery(d Delivery) error {
	var next any
	if !d.NextAt.IsZero() {
		next = d.NextAt
	}
	_, err := p.DB.Exec(`INSERT INTO webhook_deliveries
		(id, tenant_id, endpoint_id, event, attempts, status, last_code, last_error, next_at, updated_at, body)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
		ON CONFLICT (id) DO UPDATE SET attempts=EXCLUDED.attempts, status=EXCLUDED.status, last_code=EXCLUDED.last_code,
			last_error=EXCLUDED.last_error, next_at=EXCLUDED.next_at, updated_at=EXCLUDED.updated_at`,
		d.ID, d.TenantID, d.EndpointID, d.Event, d.Attempts, d.Status, d.LastCode, d.LastError, next, d.UpdatedAt, string(d.Body))
	return err
}

// LoadDeliveries trả lần gửi pending và lịch sử gần đây; xóa bản đã xong quá 30 ngày.
func (p PGDeliveryStore) LoadDeliveries(recent int) ([]Delivery, []Delivery, error) {
	if _, err := p.DB.Exec(`DELETE FROM webhook_deliveries WHERE status <> 'pending' AND updated_at < NOW() - INTERVAL '30 days'`); err != nil {
		return nil, nil, err
	}
	scan := func(q string, args ...any) ([]Delivery, error) {
		rows, err := p.DB.Query(q, args...)
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		var out []Delivery
		for rows.Next() {
			var d Delivery
			var next sql.NullTime
			var body string
			if err := rows.Scan(&d.ID, &d.TenantID, &d.EndpointID, &d.Event, &d.Attempts, &d.Status, &d.LastCode, &d.LastError, &next, &d.UpdatedAt, &body); err != nil {
				return nil, err
			}
			if next.Valid {
				d.NextAt = next.Time.UTC()
			}
			d.UpdatedAt = d.UpdatedAt.UTC()
			d.Body = []byte(body)
			out = append(out, d)
		}
		return out, rows.Err()
	}
	const cols = `id, tenant_id, endpoint_id, event, attempts, status, last_code, last_error, next_at, updated_at, body`
	pending, err := scan(`SELECT ` + cols + ` FROM webhook_deliveries WHERE status = 'pending' ORDER BY next_at`)
	if err != nil {
		return nil, nil, err
	}
	hist, err := scan(`SELECT * FROM (SELECT `+cols+` FROM webhook_deliveries ORDER BY updated_at DESC LIMIT $1) t ORDER BY updated_at`, recent)
	return pending, hist, err
}

