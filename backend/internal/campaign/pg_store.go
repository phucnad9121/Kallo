package campaign

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

// PGStore lưu chiến dịch vào PostgreSQL (migration 008).
type PGStore struct{ DB *sql.DB }

const campaignCols = `id, tenant_id, name, status, agents::text, weekdays::text, start_time, end_time, max_attempts, retry_minutes, wrap_up, created_at`

const contactCols = `id, tenant_id, campaign_id, phone, name, note, status, attempts, dials, next_at, prefer_agent, agent,
	linked_id, last_result, last_dial_at, connected_at, billsec, outcome, outcome_note`

type scanner interface{ Scan(dest ...any) error }

func scanCampaign(r scanner) (Campaign, error) {
	var c Campaign
	var agents, days string
	err := r.Scan(&c.ID, &c.TenantID, &c.Name, &c.Status, &agents, &days, &c.StartTime, &c.EndTime,
		&c.MaxAttempts, &c.RetryMinutes, &c.WrapUp, &c.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return c, ErrNotFound
	}
	if err != nil {
		return c, err
	}
	if err := json.Unmarshal([]byte(agents), &c.Agents); err != nil {
		return c, err
	}
	return c, json.Unmarshal([]byte(days), &c.Weekdays)
}

func scanContact(r scanner) (Contact, error) {
	var c Contact
	var dial, conn sql.NullTime
	err := r.Scan(&c.ID, &c.TenantID, &c.CampaignID, &c.Phone, &c.Name, &c.Note, &c.Status, &c.Attempts, &c.Dials,
		&c.NextAt, &c.PreferAgent, &c.Agent, &c.LinkedID, &c.LastResult, &dial, &conn, &c.Billsec, &c.Outcome, &c.OutcomeNote)
	if errors.Is(err, sql.ErrNoRows) {
		return c, ErrNotFound
	}
	if dial.Valid {
		c.LastDialAt = &dial.Time
	}
	if conn.Valid {
		c.ConnectedAt = &conn.Time
	}
	return c, err
}

func queryAll[T any](db *sql.DB, scan func(scanner) (T, error), q string, args ...any) ([]T, error) {
	rows, err := db.Query(q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []T{}
	for rows.Next() {
		v, err := scan(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func affected(res sql.Result, err error) (bool, error) {
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n > 0, err
}

func mustOne(ok bool, err error) error {
	if err == nil && !ok {
		return ErrNotFound
	}
	return err
}

func (p PGStore) SaveCampaign(c Campaign) error {
	agents, _ := json.Marshal(c.Agents)
	days, _ := json.Marshal(c.Weekdays)
	_, err := p.DB.Exec(`INSERT INTO campaigns (id, tenant_id, name, status, agents, weekdays, start_time, end_time,
			max_attempts, retry_minutes, wrap_up, created_at)
		VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8,$9,$10,$11,$12)
		ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, status=EXCLUDED.status, agents=EXCLUDED.agents,
			weekdays=EXCLUDED.weekdays, start_time=EXCLUDED.start_time, end_time=EXCLUDED.end_time,
			max_attempts=EXCLUDED.max_attempts, retry_minutes=EXCLUDED.retry_minutes, wrap_up=EXCLUDED.wrap_up
		WHERE campaigns.tenant_id = EXCLUDED.tenant_id`,
		c.ID, c.TenantID, c.Name, c.Status, string(agents), string(days), c.StartTime, c.EndTime,
		c.MaxAttempts, c.RetryMinutes, c.WrapUp, c.CreatedAt)
	return err
}

func (p PGStore) SetStatus(tenantID, id, status string) error {
	return mustOne(affected(p.DB.Exec(`UPDATE campaigns SET status=$3 WHERE tenant_id=$1 AND id=$2`, tenantID, id, status)))
}

func (p PGStore) DeleteCampaign(tenantID, id string) error {
	return mustOne(affected(p.DB.Exec(`DELETE FROM campaigns WHERE tenant_id=$1 AND id=$2`, tenantID, id)))
}

func (p PGStore) GetCampaign(tenantID, id string) (Campaign, error) {
	return scanCampaign(p.DB.QueryRow(`SELECT `+campaignCols+` FROM campaigns WHERE tenant_id=$1 AND id=$2`, tenantID, id))
}

func (p PGStore) ListCampaigns(tenantID string) ([]Campaign, error) {
	return queryAll(p.DB, scanCampaign, `SELECT `+campaignCols+` FROM campaigns WHERE tenant_id=$1 ORDER BY created_at DESC`, tenantID)
}

func (p PGStore) RunningCampaigns() ([]Campaign, error) {
	return queryAll(p.DB, scanCampaign, `SELECT `+campaignCols+` FROM campaigns WHERE status='running' ORDER BY created_at DESC`)
}

func (p PGStore) Stats(campaignID string) (Stats, error) {
	var s Stats
	err := p.DB.QueryRow(`SELECT COUNT(*),
			COUNT(*) FILTER (WHERE status='pending'),
			COUNT(*) FILTER (WHERE status IN ('ringing','dialing')),
			COUNT(*) FILTER (WHERE status='answered'),
			COUNT(*) FILTER (WHERE status='callback'),
			COUNT(*) FILTER (WHERE status='unreachable'),
			COUNT(*) FILTER (WHERE status='blocked'),
			COUNT(*) FILTER (WHERE dials > 0),
			COUNT(connected_at),
			COALESCE(SUM(dials), 0)
		FROM campaign_contacts WHERE campaign_id=$1`, campaignID).
		Scan(&s.Total, &s.Pending, &s.InProgress, &s.Answered, &s.Callback, &s.Unreachable, &s.Blocked, &s.Dialed, &s.Connected, &s.Dials)
	return s, err
}

func (p PGStore) AddContacts(contacts []Contact) (int, error) {
	tx, err := p.DB.Begin()
	if err != nil {
		return 0, err
	}
	defer func() { _ = tx.Rollback() }()
	added := 0
	const cols, batch = 8, 500
	for len(contacts) > 0 {
		part := contacts[:min(batch, len(contacts))]
		contacts = contacts[len(part):]
		rows := make([]string, 0, len(part))
		args := make([]any, 0, len(part)*cols)
		for i, c := range part {
			b := i * cols
			rows = append(rows, fmt.Sprintf("($%d,$%d,$%d,$%d,$%d,$%d,$%d,$%d)", b+1, b+2, b+3, b+4, b+5, b+6, b+7, b+8))
			args = append(args, c.ID, c.TenantID, c.CampaignID, c.Phone, c.Name, c.Note, c.Status, c.NextAt)
		}
		res, err := tx.Exec(`INSERT INTO campaign_contacts (id, tenant_id, campaign_id, phone, name, note, status, next_at) VALUES `+
			strings.Join(rows, ",")+` ON CONFLICT (campaign_id, phone) DO NOTHING`, args...)
		if err != nil {
			return 0, err
		}
		n, err := res.RowsAffected()
		if err != nil {
			return 0, err
		}
		added += int(n)
	}
	return added, tx.Commit()
}

func (p PGStore) ListContacts(tenantID, campaignID, status string, page, size int) ([]Contact, int, error) {
	const where = ` FROM campaign_contacts WHERE tenant_id=$1 AND campaign_id=$2 AND ($3='' OR status=$3)`
	var total int
	if err := p.DB.QueryRow(`SELECT COUNT(*)`+where, tenantID, campaignID, status).Scan(&total); err != nil {
		return nil, 0, err
	}
	list, err := queryAll(p.DB, scanContact, `SELECT `+contactCols+where+` ORDER BY seq LIMIT $4 OFFSET $5`,
		tenantID, campaignID, status, size, (page-1)*size)
	return list, total, err
}

func (p PGStore) AgentContacts(tenantID, agent string, limit int) ([]Contact, error) {
	return queryAll(p.DB, scanContact, `SELECT `+contactCols+` FROM campaign_contacts
		WHERE tenant_id=$1 AND agent=$2 AND last_dial_at IS NOT NULL ORDER BY last_dial_at DESC LIMIT $3`, tenantID, agent, limit)
}

func (p PGStore) GetContact(tenantID, id string) (Contact, error) {
	return scanContact(p.DB.QueryRow(`SELECT `+contactCols+` FROM campaign_contacts WHERE tenant_id=$1 AND id=$2`, tenantID, id))
}

func (p PGStore) ContactByLinkedID(linkedID string) (Contact, error) {
	if linkedID == "" {
		return Contact{}, ErrNotFound
	}
	return scanContact(p.DB.QueryRow(`SELECT `+contactCols+` FROM campaign_contacts WHERE linked_id=$1 AND linked_id <> ''`, linkedID))
}

func (p PGStore) InFlight() ([]Contact, error) {
	return queryAll(p.DB, scanContact, `SELECT `+contactCols+` FROM campaign_contacts WHERE status IN ('ringing','dialing')`)
}

func (p PGStore) DoNotCall(tenantID, phone string) (bool, error) {
	var found bool
	err := p.DB.QueryRow(`SELECT EXISTS (SELECT 1 FROM campaign_contacts WHERE tenant_id=$1 AND phone=$2 AND outcome='dnc')`,
		tenantID, phone).Scan(&found)
	return found, err
}

func (p PGStore) Claim(campaignID, agent, linkedID string, now time.Time) (Contact, error) {
	return scanContact(p.DB.QueryRow(`UPDATE campaign_contacts SET status='ringing', agent=$2, linked_id=$3, last_dial_at=$4
		WHERE id = (
			SELECT cc.id FROM campaign_contacts cc JOIN campaigns c ON c.id = cc.campaign_id
			WHERE cc.campaign_id=$1 AND c.status='running' AND cc.status IN ('pending','callback') AND cc.next_at <= $4
				AND (cc.prefer_agent IN ('', $2) OR cc.next_at <= $5)
			ORDER BY (cc.status='callback') DESC, cc.next_at, cc.seq
			LIMIT 1 FOR UPDATE OF cc SKIP LOCKED)
		RETURNING `+contactCols, campaignID, agent, linkedID, now, now.Add(-preferWindow)))
}

func (p PGStore) UpdateContact(c Contact, expect string) (bool, error) {
	return affected(p.DB.Exec(`UPDATE campaign_contacts SET status=$3, attempts=$4, dials=$5, next_at=$6, prefer_agent=$7,
			agent=$8, linked_id=$9, last_result=$10, last_dial_at=$11, connected_at=$12, billsec=$13, outcome=$14, outcome_note=$15
		WHERE id=$1 AND status=$2 AND tenant_id=$16`,
		c.ID, expect, c.Status, c.Attempts, c.Dials, c.NextAt, c.PreferAgent, c.Agent, c.LinkedID, c.LastResult,
		c.LastDialAt, c.ConnectedAt, c.Billsec, c.Outcome, c.OutcomeNote, c.TenantID))
}
