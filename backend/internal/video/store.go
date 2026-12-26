package video

import (
	"database/sql"
	"encoding/json"
	"errors"
	"sort"
	"sync"
)

// Filter lọc danh sách; Owner rỗng = mọi người trong tenant.
type Filter struct {
	TenantID, Owner, Status string
	Limit, Offset           int
}

// Store lưu cuộc gọi video. Update chạy fn khi đang khóa dòng, chỉ ghi khi fn trả true.
type Store interface {
	Create(c Call) error
	Get(id string) (Call, error)
	GetByInvite(hash string) (Call, error)
	List(f Filter) ([]Call, int, error)
	// Pending trả cuộc chưa kết thúc, và cuộc đã kết thúc nhưng chưa mở lại queue cho nhân viên.
	Pending() ([]Call, error)
	Update(id string, fn func(*Call) bool) (Call, bool, error)
}

// ---------------------------------------------------------------- Bộ nhớ (test, chạy không có Postgres)

type MemoryStore struct {
	mu    sync.Mutex
	calls map[string]Call
}

func NewMemoryStore() *MemoryStore { return &MemoryStore{calls: map[string]Call{}} }

func (m *MemoryStore) find(match func(Call) bool) []Call {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Call{}
	for _, c := range m.calls {
		if match(c) {
			out = append(out, c)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.After(out[j].CreatedAt) })
	return out
}

func first(list []Call) (Call, error) {
	if len(list) == 0 {
		return Call{}, ErrNotFound
	}
	return list[0], nil
}

func (m *MemoryStore) Create(c Call) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.calls[c.ID] = c
	return nil
}

func (m *MemoryStore) Get(id string) (Call, error) {
	return first(m.find(func(c Call) bool { return c.ID == id }))
}

func (m *MemoryStore) GetByInvite(hash string) (Call, error) {
	return first(m.find(func(c Call) bool { return c.InviteHash == hash }))
}

func (m *MemoryStore) List(f Filter) ([]Call, int, error) {
	all := m.find(func(c Call) bool {
		return c.TenantID == f.TenantID && (f.Owner == "" || c.CreatedBy == f.Owner) && (f.Status == "" || c.Status == f.Status)
	})
	from := min(f.Offset, len(all))
	return all[from:min(from+f.Limit, len(all))], len(all), nil
}

func (m *MemoryStore) Pending() ([]Call, error) {
	return m.find(func(c Call) bool { return c.Live() || c.AutoPaused }), nil
}

func (m *MemoryStore) Update(id string, fn func(*Call) bool) (Call, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, ok := m.calls[id]
	if !ok {
		return Call{}, false, ErrNotFound
	}
	changed := fn(&c)
	if changed {
		m.calls[id] = c
	}
	return c, changed, nil
}

// ---------------------------------------------------------------- PostgreSQL (migration 010)

type PGStore struct{ DB *sql.DB }

const cols = `id, tenant_id, created_by, guest_name, status, end_reason, invite_hash, invite_expires_at, created_at,
	started_at, ended_at, room_sid, peers::text, auto_paused`

func scan(r interface{ Scan(...any) error }) (Call, error) {
	var c Call
	var started, ended sql.NullTime
	var peers string
	err := r.Scan(&c.ID, &c.TenantID, &c.CreatedBy, &c.GuestName, &c.Status, &c.EndReason, &c.InviteHash,
		&c.InviteExpiresAt, &c.CreatedAt, &started, &ended, &c.RoomSID, &peers, &c.AutoPaused)
	if errors.Is(err, sql.ErrNoRows) {
		return c, ErrNotFound
	}
	if err != nil {
		return c, err
	}
	if started.Valid {
		c.StartedAt = &started.Time
	}
	if ended.Valid {
		c.EndedAt = &ended.Time
	}
	return c, json.Unmarshal([]byte(peers), &c.Peers)
}

func (p PGStore) query(q string, args ...any) ([]Call, error) {
	rows, err := p.DB.Query(q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Call{}
	for rows.Next() {
		c, err := scan(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (p PGStore) Create(c Call) error {
	_, err := p.DB.Exec(`INSERT INTO video_calls (id, tenant_id, created_by, status, invite_hash, invite_expires_at, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)`, c.ID, c.TenantID, c.CreatedBy, c.Status, c.InviteHash, c.InviteExpiresAt, c.CreatedAt)
	return err
}

func (p PGStore) Get(id string) (Call, error) {
	return scan(p.DB.QueryRow(`SELECT `+cols+` FROM video_calls WHERE id=$1`, id))
}

func (p PGStore) GetByInvite(hash string) (Call, error) {
	return scan(p.DB.QueryRow(`SELECT `+cols+` FROM video_calls WHERE invite_hash=$1`, hash))
}

func (p PGStore) List(f Filter) ([]Call, int, error) {
	const where = ` FROM video_calls WHERE tenant_id=$1 AND ($2='' OR created_by=$2) AND ($3='' OR status=$3)`
	var total int
	if err := p.DB.QueryRow(`SELECT COUNT(*)`+where, f.TenantID, f.Owner, f.Status).Scan(&total); err != nil {
		return nil, 0, err
	}
	list, err := p.query(`SELECT `+cols+where+` ORDER BY created_at DESC, id LIMIT $4 OFFSET $5`,
		f.TenantID, f.Owner, f.Status, f.Limit, f.Offset)
	return list, total, err
}

func (p PGStore) Pending() ([]Call, error) {
	return p.query(`SELECT ` + cols + ` FROM video_calls WHERE status IN ('waiting','active') OR auto_paused`)
}

func (p PGStore) Update(id string, fn func(*Call) bool) (Call, bool, error) {
	tx, err := p.DB.Begin()
	if err != nil {
		return Call{}, false, err
	}
	defer func() { _ = tx.Rollback() }()
	c, err := scan(tx.QueryRow(`SELECT `+cols+` FROM video_calls WHERE id=$1 FOR UPDATE`, id))
	if err != nil {
		return Call{}, false, err
	}
	if !fn(&c) {
		return c, false, nil
	}
	peers, _ := json.Marshal(c.Peers)
	if _, err = tx.Exec(`UPDATE video_calls SET guest_name=$2, status=$3, end_reason=$4, started_at=$5, ended_at=$6,
			room_sid=$7, peers=$8::jsonb, auto_paused=$9 WHERE id=$1`,
		c.ID, c.GuestName, c.Status, c.EndReason, c.StartedAt, c.EndedAt, c.RoomSID, string(peers), c.AutoPaused); err != nil {
		return Call{}, false, err
	}
	return c, true, tx.Commit()
}
