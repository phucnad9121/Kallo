package repository

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/phucnad9121/kallo/backend/internal/ai"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// PostgresStore cài đặt Store và ai.InsightStore trên PostgreSQL thật qua driver pgx/v5.
type PostgresStore struct {
	db *sql.DB
}

func NewPostgresStore(db *sql.DB) *PostgresStore {
	return &PostgresStore{db: db}
}

// SaveUser tạo hoặc cập nhật mật khẩu theo email: admin seed luôn khớp ADMIN_PASSWORD trong .env
// (đổi .env rồi khởi động lại là mật khẩu cũ, kể cả admin123 thời dev, hết hiệu lực).
func (p *PostgresStore) SaveUser(u domain.User) error {
	_, err := p.db.Exec(
		`INSERT INTO users (id, tenant_id, email, password_hash, role)
		 VALUES ($1, $2, $3, $4, $5)
		 ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
		u.ID, u.TenantID, u.Email, u.PasswordHash, u.Role,
	)
	return err
}

func (p *PostgresStore) FindUserByEmail(email string) (domain.User, error) {
	var u domain.User
	err := p.db.QueryRow(
		`SELECT id, tenant_id, email, password_hash, role FROM users WHERE email = $1`,
		email,
	).Scan(&u.ID, &u.TenantID, &u.Email, &u.PasswordHash, &u.Role)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.User{}, ErrNotFound
	}
	return u, err
}

func (p *PostgresStore) AgentExtension(tenantID, userID string) (string, error) {
	var ext string
	err := p.db.QueryRow(
		`SELECT extension FROM agents WHERE tenant_id = $1 AND user_id = $2 ORDER BY created_at LIMIT 1`,
		tenantID, userID,
	).Scan(&ext)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return ext, err
}

func (p *PostgresStore) ListAgents(tenantID string) []domain.Agent {
	rows, err := p.db.Query(
		`SELECT a.id, a.tenant_id, COALESCE(a.user_id, ''), a.name, COALESCE(u.email, ''), COALESCE(u.role, ''), a.extension
		 FROM agents a LEFT JOIN users u ON u.id = a.user_id
		 WHERE a.tenant_id = $1 ORDER BY a.extension`, tenantID)
	if err != nil {
		return []domain.Agent{}
	}
	defer rows.Close()
	out := []domain.Agent{}
	for rows.Next() {
		var a domain.Agent
		if rows.Scan(&a.ID, &a.TenantID, &a.UserID, &a.Name, &a.Email, &a.Role, &a.Extension) == nil {
			out = append(out, a)
		}
	}
	return out
}

func (p *PostgresStore) CreateAgent(u domain.User, a domain.Agent) error {
	tx, err := p.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback() //nolint:errcheck // rollback sau commit là vô hại
	if _, err := tx.Exec(
		`INSERT INTO users (id, tenant_id, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)`,
		u.ID, u.TenantID, u.Email, u.PasswordHash, u.Role,
	); err != nil {
		return dupToConflict(err)
	}
	if _, err := tx.Exec(
		`INSERT INTO agents (id, tenant_id, user_id, name, extension) VALUES ($1, $2, $3, $4, $5)`,
		a.ID, a.TenantID, a.UserID, a.Name, a.Extension,
	); err != nil {
		return dupToConflict(err)
	}
	return tx.Commit()
}

func (p *PostgresStore) UpdateAgent(tenantID, id, name, extension string) error {
	res, err := p.db.Exec(
		`UPDATE agents SET name = $3, extension = $4 WHERE tenant_id = $1 AND id = $2`,
		tenantID, id, name, extension,
	)
	if err != nil {
		return dupToConflict(err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

func (p *PostgresStore) DeleteAgent(tenantID, id string) error {
	tx, err := p.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback() //nolint:errcheck
	var userID sql.NullString
	err = tx.QueryRow(`DELETE FROM agents WHERE tenant_id = $1 AND id = $2 RETURNING user_id`, tenantID, id).Scan(&userID)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	} else if err != nil {
		return err
	}
	if userID.Valid {
		if _, err := tx.Exec(`DELETE FROM users WHERE tenant_id = $1 AND id = $2`, tenantID, userID.String); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func dupToConflict(err error) error {
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		return ErrConflict
	}
	return err
}

func (p *PostgresStore) ListExtensions(tenantID string) []domain.Extension {
	return p.queryExtensions(`WHERE tenant_id = $1 ORDER BY number`, tenantID)
}

func (p *PostgresStore) ListAllExtensions() []domain.Extension {
	return p.queryExtensions(`ORDER BY tenant_id, number`)
}

func (p *PostgresStore) queryExtensions(cond string, args ...any) []domain.Extension {
	rows, err := p.db.Query(
		`SELECT id, tenant_id, number, display_name, password, active, COALESCE(external_user_id,''), ring_timeout
		 FROM extensions `+cond,
		args...,
	)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var out []domain.Extension
	for rows.Next() {
		var e domain.Extension
		if rows.Scan(&e.ID, &e.TenantID, &e.Number, &e.DisplayName, &e.Password, &e.Active, &e.ExternalUserID, &e.RingTimeout) == nil {
			out = append(out, e)
		}
	}
	return out
}

func (p *PostgresStore) CreateExtension(ext domain.Extension) error {
	_, err := p.db.Exec(
		`INSERT INTO extensions (id, tenant_id, number, display_name, password, active, external_user_id, ring_timeout)
		 VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, ''), $8)`,
		ext.ID, ext.TenantID, ext.Number, ext.DisplayName, ext.Password, ext.Active, ext.ExternalUserID, ringOrDefault(ext.RingTimeout),
	)
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		return ErrConflict
	}
	return err
}

func (p *PostgresStore) UpdateExtension(ext domain.Extension) error {
	res, err := p.db.Exec(
		`UPDATE extensions SET display_name = $3, external_user_id = NULLIF($4, ''), ring_timeout = $5
		 WHERE tenant_id = $1 AND id = $2`,
		ext.TenantID, ext.ID, ext.DisplayName, ext.ExternalUserID, ringOrDefault(ext.RingTimeout),
	)
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		return ErrConflict
	}
	return affectedOrNotFound(res, err)
}

func ringOrDefault(sec int) int {
	if sec <= 0 {
		return 30
	}
	return sec
}

func (p *PostgresStore) DeleteExtension(tenantID, id string) error {
	res, err := p.db.Exec(`DELETE FROM extensions WHERE tenant_id = $1 AND id = $2`, tenantID, id)
	if err != nil {
		return err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return ErrNotFound
	}
	return nil
}

func (p *PostgresStore) ListQueues(tenantID string) []domain.Queue {
	rows, err := p.db.Query(
		`SELECT id, tenant_id, name, strategy FROM queues WHERE tenant_id = $1 ORDER BY name`,
		tenantID,
	)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var out []domain.Queue
	for rows.Next() {
		var q domain.Queue
		if rows.Scan(&q.ID, &q.TenantID, &q.Name, &q.Strategy) == nil {
			q.Members = p.listQueueMembers(tenantID, q.ID)
			out = append(out, q)
		}
	}
	return out
}

func (p *PostgresStore) listQueueMembers(tenantID, queueID string) []string {
	rows, err := p.db.Query(
		`SELECT extension FROM queue_members WHERE tenant_id = $1 AND queue_id = $2 ORDER BY extension`,
		tenantID, queueID,
	)
	if err != nil {
		return nil
	}
	defer rows.Close()
	var members []string
	for rows.Next() {
		var ext string
		if rows.Scan(&ext) == nil {
			members = append(members, ext)
		}
	}
	return members
}

func (p *PostgresStore) CreateQueue(q domain.Queue) error {
	_, err := p.db.Exec(
		`INSERT INTO queues (id, tenant_id, name, strategy) VALUES ($1, $2, $3, $4)`,
		q.ID, q.TenantID, q.Name, q.Strategy,
	)
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		return ErrConflict
	}
	return err
}

func (p *PostgresStore) GetQueue(tenantID, id string) (domain.Queue, error) {
	var q domain.Queue
	err := p.db.QueryRow(
		`SELECT id, tenant_id, name, strategy FROM queues WHERE tenant_id = $1 AND id = $2`,
		tenantID, id,
	).Scan(&q.ID, &q.TenantID, &q.Name, &q.Strategy)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Queue{}, ErrNotFound
	}
	if err == nil {
		q.Members = p.listQueueMembers(tenantID, q.ID)
	}
	return q, err
}

func (p *PostgresStore) AddQueueMember(tenantID, queueID, ext string) error {
	_, err := p.db.Exec(
		`INSERT INTO queue_members (queue_id, tenant_id, extension) VALUES ($1, $2, $3)
		 ON CONFLICT (queue_id, extension) DO NOTHING`,
		queueID, tenantID, ext,
	)
	return err
}

func (p *PostgresStore) RemoveQueueMember(tenantID, queueID, ext string) error {
	_, err := p.db.Exec(
		`DELETE FROM queue_members WHERE tenant_id = $1 AND queue_id = $2 AND extension = $3`,
		tenantID, queueID, ext,
	)
	return err
}

// UpsertCallLog chống ghi trùng ở tầng DB bằng ON CONFLICT (linked_id) DO NOTHING.
func (p *PostgresStore) UpsertCallLog(c domain.CallLog) (bool, error) {
	res, err := p.db.Exec(
		`INSERT INTO call_logs (id, tenant_id, linked_id, direction, caller, callee, agent_id, queue_id, disposition, duration, billsec, recording_path, ended_at, sip_call_id)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
		 ON CONFLICT (linked_id) DO NOTHING`,
		c.ID, c.TenantID, c.LinkedID, c.Direction, c.Caller, c.Callee,
		c.AgentID, c.QueueID, c.Disposition, c.Duration, c.Billsec, c.RecordingPath, c.EndedAt, c.SipCallID,
	)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

func (p *PostgresStore) ListCallLogs(f domain.CallFilter) ([]domain.CallLog, int) {
	where := []string{"tenant_id = $1"}
	args := []any{f.TenantID}
	idx := 2
	if f.Caller != "" {
		where = append(where, fmt.Sprintf("caller = $%d", idx))
		args = append(args, f.Caller)
		idx++
	}
	if f.Callee != "" {
		where = append(where, fmt.Sprintf("callee = $%d", idx))
		args = append(args, f.Callee)
		idx++
	}
	if f.Disposition != "" {
		where = append(where, fmt.Sprintf("disposition = $%d", idx))
		args = append(args, f.Disposition)
		idx++
	}
	if f.AgentID != "" {
		where = append(where, fmt.Sprintf("agent_id = $%d", idx))
		args = append(args, f.AgentID)
		idx++
	}
	if !f.Since.IsZero() {
		where = append(where, fmt.Sprintf("ended_at >= $%d", idx))
		args = append(args, f.Since)
		idx++
	}
	if !f.Until.IsZero() {
		where = append(where, fmt.Sprintf("ended_at < $%d", idx))
		args = append(args, f.Until)
		idx++
	}
	cond := strings.Join(where, " AND ")

	var total int
	_ = p.db.QueryRow("SELECT COUNT(*) FROM call_logs WHERE "+cond, args...).Scan(&total)

	page := f.Page
	if page < 1 {
		page = 1
	}
	size := f.PageSize
	if size < 1 {
		size = 20
	}
	offset := (page - 1) * size
	query := fmt.Sprintf(
		`SELECT id, tenant_id, linked_id, direction, caller, callee, COALESCE(agent_id,''), COALESCE(queue_id,''),
		        disposition, duration, billsec, COALESCE(recording_path,''), ended_at, COALESCE(sip_call_id,'')
		 FROM call_logs WHERE %s ORDER BY ended_at DESC LIMIT $%d OFFSET $%d`,
		cond, idx, idx+1,
	)
	args = append(args, size, offset)

	rows, err := p.db.Query(query, args...)
	if err != nil {
		return []domain.CallLog{}, total
	}
	defer rows.Close()

	items := []domain.CallLog{}
	for rows.Next() {
		var c domain.CallLog
		if rows.Scan(&c.ID, &c.TenantID, &c.LinkedID, &c.Direction, &c.Caller, &c.Callee,
			&c.AgentID, &c.QueueID, &c.Disposition, &c.Duration, &c.Billsec, &c.RecordingPath, &c.EndedAt, &c.SipCallID) == nil {
			items = append(items, c)
		}
	}
	return items, total
}

func (p *PostgresStore) GetCallLogByLinkedID(tenantID, linkedID string) (domain.CallLog, error) {
	var id string
	err := p.db.QueryRow(`SELECT id FROM call_logs WHERE tenant_id = $1 AND linked_id = $2`, tenantID, linkedID).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.CallLog{}, ErrNotFound
	}
	if err != nil {
		return domain.CallLog{}, err
	}
	return p.GetCallLog(id)
}

func (p *PostgresStore) GetCallLog(id string) (domain.CallLog, error) {
	var c domain.CallLog
	err := p.db.QueryRow(
		`SELECT id, tenant_id, linked_id, direction, caller, callee, COALESCE(agent_id,''), COALESCE(queue_id,''),
		        disposition, duration, billsec, COALESCE(recording_path,''), ended_at, COALESCE(sip_call_id,'')
		 FROM call_logs WHERE id = $1`,
		id,
	).Scan(&c.ID, &c.TenantID, &c.LinkedID, &c.Direction, &c.Caller, &c.Callee,
		&c.AgentID, &c.QueueID, &c.Disposition, &c.Duration, &c.Billsec, &c.RecordingPath, &c.EndedAt, &c.SipCallID)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.CallLog{}, ErrNotFound
	}
	return c, err
}

// Save lưu kết quả phân tích AI vào bảng call_ai_insights (triển khai ai.InsightStore).
func (p *PostgresStore) Save(ins ai.Insight) error {
	transcript := ins.Transcript
	if transcript == "" && len(ins.Segments) > 0 {
		if raw, err := json.Marshal(ins.Segments); err == nil {
			transcript = string(raw)
		}
	}
	_, err := p.db.Exec(
		`INSERT INTO call_ai_insights (id, tenant_id, call_id, status, transcript, summary, sentiment, agent_score, updated_at)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
		 ON CONFLICT (call_id) DO UPDATE SET
		   status=EXCLUDED.status, transcript=EXCLUDED.transcript, summary=EXCLUDED.summary,
		   sentiment=EXCLUDED.sentiment, agent_score=EXCLUDED.agent_score, updated_at=NOW()`,
		"ins-"+ins.CallID, ins.TenantID, ins.CallID, ins.Status, transcript, ins.Summary, ins.Sentiment, ins.AgentScore,
	)
	return err
}

func (p *PostgresStore) Get(callID string) (ai.Insight, error) {
	var ins ai.Insight
	err := p.db.QueryRow(
		`SELECT call_id, tenant_id, status, COALESCE(transcript,''), COALESCE(summary,''), COALESCE(sentiment,''), COALESCE(agent_score,0)
		 FROM call_ai_insights WHERE call_id = $1`,
		callID,
	).Scan(&ins.CallID, &ins.TenantID, &ins.Status, &ins.Transcript, &ins.Summary, &ins.Sentiment, &ins.AgentScore)
	if errors.Is(err, sql.ErrNoRows) {
		return ai.Insight{}, ai.ErrInsightNotFound
	}
	return ins, err
}
