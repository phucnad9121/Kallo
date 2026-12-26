package store

import (
	"database/sql"
	"encoding/json"
	"errors"
	"strconv"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
)

// Postgres cài đặt Store trên PostgreSQL. Hàng đợi là bảng ai_jobs, lấy việc bằng FOR UPDATE SKIP LOCKED.
type Postgres struct{ DB *sql.DB }

const columns = `id, tenant_id, source, COALESCE(call_id,''), external_ref, agent_id, profile_id, profile_version, status, step,
	error_code, error, meta, audio, duration_sec, redacted, findings, review, occurred_at, created_at, completed_at`

type scanner interface{ Scan(...any) error }

func scanAnalysis(r scanner, extra ...any) (model.Analysis, error) {
	var (
		a                             model.Analysis
		meta, audio, findings, review []byte
		done                          sql.NullTime
	)
	err := r.Scan(append([]any{&a.ID, &a.TenantID, &a.Source, &a.CallID, &a.ExternalRef, &a.AgentID, &a.ProfileID, &a.ProfileVersion,
		&a.Status, &a.Step, &a.ErrorCode, &a.Error, &meta, &audio, &a.DurationSec, &a.Redacted, &findings, &review,
		&a.OccurredAt, &a.CreatedAt, &done}, extra...)...)
	if errors.Is(err, sql.ErrNoRows) {
		return a, ErrNotFound
	}
	if err != nil {
		return a, err
	}
	if done.Valid {
		a.CompletedAt = &done.Time
	}
	for _, f := range []struct {
		raw []byte
		dst any
	}{{meta, &a.Meta}, {audio, &a.Audio}, {findings, &a.Findings}, {review, &a.Review}} {
		if len(f.raw) > 0 {
			if err := json.Unmarshal(f.raw, f.dst); err != nil {
				return a, err
			}
		}
	}
	return a, nil
}

func toJSON(v any) string {
	raw, _ := json.Marshal(v)
	return string(raw)
}

func (p Postgres) tx(fn func(*sql.Tx) error) error {
	tx, err := p.DB.Begin()
	if err != nil {
		return err
	}
	if err := fn(tx); err != nil {
		_ = tx.Rollback()
		return err
	}
	return tx.Commit()
}

func (p Postgres) Create(a model.Analysis, given []transcribe.Utterance) error {
	return p.tx(func(tx *sql.Tx) error {
		var call any
		if a.CallID != "" {
			call = a.CallID
		}
		if _, err := tx.Exec(`INSERT INTO ai_analyses (id, tenant_id, source, call_id, external_ref, agent_id, profile_id, status, meta, audio, duration_sec, occurred_at)
			VALUES ($1,$2,$3,$4,$5,$6,$7,'pending',$8,$9,$10,$11)`,
			a.ID, a.TenantID, a.Source, call, a.ExternalRef, a.AgentID, a.ProfileID, toJSON(a.Meta), toJSON(a.Audio), a.DurationSec, a.OccurredAt); err != nil {
			return err
		}
		if given != nil {
			if _, err := tx.Exec(`INSERT INTO ai_transcript_parts (analysis_id, tenant_id, part_key, utterances) VALUES ($1,$2,$3,$4)`,
				a.ID, a.TenantID, givenPart, toJSON(given)); err != nil {
				return err
			}
		}
		_, err := tx.Exec(`INSERT INTO ai_jobs (tenant_id, analysis_id, from_step) VALUES ($1,$2,$3)`, a.TenantID, a.ID, model.StepTranscribe)
		return err
	})
}

func (p Postgres) one(where string, args ...any) (model.Analysis, error) {
	var segs []byte
	a, err := scanAnalysis(p.DB.QueryRow(`SELECT `+columns+`, segments FROM ai_analyses WHERE `+where, args...), &segs)
	if err == nil && len(segs) > 0 {
		err = json.Unmarshal(segs, &a.Segments)
	}
	return a, err
}

func (p Postgres) Get(tenantID, id string) (model.Analysis, error) {
	return p.one(`tenant_id=$1 AND id=$2`, tenantID, id)
}

func (p Postgres) GetByCall(tenantID, callID string) (model.Analysis, error) {
	return p.one(`tenant_id=$1 AND call_id=$2`, tenantID, callID)
}

func (p Postgres) query(q string, args ...any) ([]model.Analysis, error) {
	rows, err := p.DB.Query(q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []model.Analysis
	for rows.Next() {
		a, err := scanAnalysis(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (p Postgres) List(f Filter) ([]model.Analysis, error) {
	where, args := `tenant_id=$1`, []any{f.TenantID}
	and := func(cond string, v any) {
		args = append(args, v)
		where += ` AND ` + cond + `$` + strconv.Itoa(len(args))
	}
	if !f.Since.IsZero() {
		and(`occurred_at >= `, f.Since)
	}
	if !f.Until.IsZero() {
		and(`occurred_at < `, f.Until)
	}
	for _, c := range [][2]string{{`agent_id = `, f.AgentID}, {`status = `, f.Status}, {`source = `, f.Source}, {`external_ref = `, f.ExternalRef}} {
		if c[1] != "" {
			and(c[0], c[1])
		}
	}
	all, err := p.query(`SELECT `+columns+` FROM ai_analyses WHERE `+where+` ORDER BY occurred_at DESC LIMIT `+strconv.Itoa(MaxListed), args...)
	if err != nil {
		return nil, err
	}
	out := all[:0]
	for _, a := range all {
		if f.Match(a) {
			out = append(out, a)
		}
	}
	return out, nil
}

func (p Postgres) Requeue(tenantID, id, fromStep, profileID string) error {
	return p.tx(func(tx *sql.Tx) error {
		// Khóa dòng phân tích để hai lần bấm "phân tích lại" cùng lúc chỉ tạo một việc.
		var found string
		err := tx.QueryRow(`SELECT id FROM ai_analyses WHERE tenant_id=$1 AND id=$2 FOR UPDATE`, tenantID, id).Scan(&found)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return err
		}
		var active int
		if err := tx.QueryRow(`SELECT count(*) FROM ai_jobs WHERE analysis_id=$1 AND status IN ('queued','running')`, id).Scan(&active); err != nil {
			return err
		}
		if active > 0 {
			return ErrBusy
		}
		if _, err := tx.Exec(`UPDATE ai_analyses SET status='pending', step='', error='', error_code='',
			profile_id=CASE WHEN $2='' THEN profile_id ELSE $2 END WHERE id=$1`, id, profileID); err != nil {
			return err
		}
		_, err = tx.Exec(`INSERT INTO ai_jobs (tenant_id, analysis_id, from_step) VALUES ($1,$2,$3)`, tenantID, id, fromStep)
		return err
	})
}

func (p Postgres) SaveReview(tenantID, id string, r *model.Review) error {
	res, err := p.DB.Exec(`UPDATE ai_analyses SET review=$3 WHERE tenant_id=$1 AND id=$2`, tenantID, id, toJSON(r))
	return affected(res, err, ErrNotFound)
}

func affected(res sql.Result, err, none error) error {
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return errors.Join(err, none)
	}
	return nil
}

func (p Postgres) PersonalValues(tenantID, id string) ([]sensitive.Value, error) {
	rows, err := p.DB.Query(`SELECT token, kind, value FROM ai_personal_values WHERE tenant_id=$1 AND analysis_id=$2 ORDER BY position`, tenantID, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []sensitive.Value
	for rows.Next() {
		var v sensitive.Value
		if err := rows.Scan(&v.Token, &v.Kind, &v.Value); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (p Postgres) Delete(tenantID, id string) (model.Analysis, error) {
	a, err := p.Get(tenantID, id)
	if err != nil {
		return a, err
	}
	return a, p.tx(func(tx *sql.Tx) error {
		// Bảng kết quả bản cũ cũng phải xóa, nếu không migration sẽ đưa dữ liệu trở lại.
		if a.CallID != "" {
			if _, err := tx.Exec(`DELETE FROM call_ai_insights WHERE tenant_id=$1 AND call_id=$2`, tenantID, a.CallID); err != nil {
				return err
			}
		}
		_, err := tx.Exec(`DELETE FROM ai_analyses WHERE tenant_id=$1 AND id=$2`, tenantID, id)
		return err
	})
}

func (p Postgres) Expired(now time.Time) ([]model.Analysis, error) {
	return p.query(`SELECT `+columns+` FROM ai_analyses a WHERE EXISTS (SELECT 1 FROM ai_settings s WHERE s.tenant_id=a.tenant_id
		AND s.retention_days > 0 AND a.occurred_at < $1::timestamptz - make_interval(days => s.retention_days)) LIMIT 500`, now)
}

func (p Postgres) Claim(worker string, lease time.Duration) (*Job, error) {
	j := Job{Worker: worker}
	err := p.tx(func(tx *sql.Tx) error {
		if err := tx.QueryRow(`UPDATE ai_jobs SET status='running', attempts=attempts+1, locked_by=$1,
			locked_until=NOW() + make_interval(secs => $2), updated_at=NOW()
			WHERE id = (SELECT id FROM ai_jobs WHERE status='queued' AND run_at <= NOW() OR status='running' AND locked_until < NOW()
				ORDER BY run_at FOR UPDATE SKIP LOCKED LIMIT 1)
			RETURNING id, tenant_id, analysis_id, from_step, attempts`, worker, lease.Seconds()).
			Scan(&j.ID, &j.TenantID, &j.AnalysisID, &j.FromStep, &j.Attempts); err != nil {
			return err
		}
		_, err := tx.Exec(`UPDATE ai_analyses SET status='processing' WHERE id=$1`, j.AnalysisID)
		return err
	})
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &j, nil
}

// hold khóa dòng việc và chỉ chạy fn khi worker này vẫn giữ việc, để worker cũ tỉnh lại muộn không ghi đè.
func (p Postgres) hold(j Job, fn func(*sql.Tx) error) error {
	return p.tx(func(tx *sql.Tx) error {
		var id int64
		err := tx.QueryRow(`SELECT id FROM ai_jobs WHERE id=$1 AND status='running' AND locked_by=$2 AND attempts=$3 FOR UPDATE`,
			j.ID, j.Worker, j.Attempts).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrLostLease
		}
		if err != nil {
			return err
		}
		return fn(tx)
	})
}

func execAll(tx *sql.Tx, stmts ...stmt) error {
	for _, s := range stmts {
		if _, err := tx.Exec(s.q, s.args...); err != nil {
			return err
		}
	}
	return nil
}

type stmt struct {
	q    string
	args []any
}

func do(q string, args ...any) stmt { return stmt{q, args} }

func (p Postgres) Extend(j Job, lease time.Duration) error {
	res, err := p.DB.Exec(`UPDATE ai_jobs SET locked_until=NOW() + make_interval(secs => $4) WHERE id=$1 AND status='running' AND locked_by=$2 AND attempts=$3`,
		j.ID, j.Worker, j.Attempts, lease.Seconds())
	return affected(res, err, ErrLostLease)
}

func (p Postgres) Parts(j Job) (map[string][]transcribe.Utterance, error) {
	rows, err := p.DB.Query(`SELECT part_key, utterances FROM ai_transcript_parts WHERE analysis_id=$1`, j.AnalysisID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string][]transcribe.Utterance{}
	for rows.Next() {
		var key string
		var raw []byte
		if err := rows.Scan(&key, &raw); err != nil {
			return nil, err
		}
		us := []transcribe.Utterance{}
		if err := json.Unmarshal(raw, &us); err != nil {
			return nil, err
		}
		out[key] = us
	}
	return out, rows.Err()
}

func (p Postgres) SavePart(j Job, key string, us []transcribe.Utterance) error {
	if us == nil {
		us = []transcribe.Utterance{}
	}
	return p.hold(j, func(tx *sql.Tx) error {
		return execAll(tx, do(`INSERT INTO ai_transcript_parts (analysis_id, tenant_id, part_key, utterances) VALUES ($1,$2,$3,$4)
			ON CONFLICT (analysis_id, part_key) DO UPDATE SET utterances=EXCLUDED.utterances`, j.AnalysisID, j.TenantID, key, toJSON(us)))
	})
}

func (p Postgres) SaveTranscript(j Job, segs []model.Segment, values []sensitive.Value, duration float64, redacted bool) error {
	return p.hold(j, func(tx *sql.Tx) error {
		stmts := []stmt{
			do(`UPDATE ai_analyses SET segments=$2, duration_sec=$3, redacted=$4, step='analyze' WHERE id=$1`, j.AnalysisID, toJSON(segs), duration, redacted),
			do(`DELETE FROM ai_personal_values WHERE analysis_id=$1`, j.AnalysisID),
			do(`DELETE FROM ai_transcript_parts WHERE analysis_id=$1`, j.AnalysisID),
			do(`UPDATE ai_jobs SET from_step='analyze', updated_at=NOW() WHERE id=$1`, j.ID),
		}
		for i, v := range values {
			stmts = append(stmts, do(`INSERT INTO ai_personal_values (analysis_id, tenant_id, position, token, kind, value) VALUES ($1,$2,$3,$4,$5,$6)`,
				j.AnalysisID, j.TenantID, i, v.Token, string(v.Kind), v.Value))
		}
		return execAll(tx, stmts...)
	})
}

func (p Postgres) Complete(j Job, f model.Findings, ref model.ProfileRef) error {
	return p.hold(j, func(tx *sql.Tx) error {
		return execAll(tx,
			do(`UPDATE ai_analyses SET status='done', step='', error='', error_code='', findings=$2, profile_id=$3, profile_version=$4, completed_at=NOW() WHERE id=$1`,
				j.AnalysisID, toJSON(f), ref.ID, ref.Version),
			do(`UPDATE ai_jobs SET status='done', locked_until=NULL, updated_at=NOW() WHERE id=$1`, j.ID))
	})
}

func (p Postgres) Retry(j Job, at time.Time, reason string) error {
	return p.hold(j, func(tx *sql.Tx) error {
		return execAll(tx,
			do(`UPDATE ai_analyses SET status='pending', error=$2 WHERE id=$1`, j.AnalysisID, reason),
			do(`UPDATE ai_jobs SET status='queued', run_at=$2, locked_until=NULL, last_error=$3, updated_at=NOW() WHERE id=$1`, j.ID, at, reason))
	})
}

func (p Postgres) Fail(j Job, code, reason string) error {
	return p.hold(j, func(tx *sql.Tx) error {
		return execAll(tx,
			do(`UPDATE ai_analyses SET status='failed', error_code=$2, error=$3 WHERE id=$1`, j.AnalysisID, code, reason),
			do(`UPDATE ai_jobs SET status='failed', locked_until=NULL, last_error=$2, updated_at=NOW() WHERE id=$1`, j.ID, reason))
	})
}

func (p Postgres) Release(j Job) error {
	return p.hold(j, func(tx *sql.Tx) error {
		return execAll(tx,
			do(`UPDATE ai_analyses SET status='pending' WHERE id=$1`, j.AnalysisID),
			do(`UPDATE ai_jobs SET status='queued', attempts=attempts-1, run_at=NOW(), locked_until=NULL, updated_at=NOW() WHERE id=$1`, j.ID))
	})
}

func (p Postgres) Unnotified(limit int) ([]Finished, error) {
	rows, err := p.DB.Query(`SELECT id, tenant_id, analysis_id FROM ai_jobs WHERE status IN ('done','failed') AND NOT notified ORDER BY id LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Finished
	for rows.Next() {
		var f Finished
		if err := rows.Scan(&f.JobID, &f.TenantID, &f.AnalysisID); err != nil {
			return nil, err
		}
		out = append(out, f)
	}
	return out, rows.Err()
}

func (p Postgres) MarkNotified(jobID int64) error {
	_, err := p.DB.Exec(`UPDATE ai_jobs SET notified=TRUE WHERE id=$1`, jobID)
	return err
}

func (p Postgres) AddUsage(tenantID, analysisID string, rs []usage.Record) error {
	return p.tx(func(tx *sql.Tx) error {
		for _, r := range rs {
			if err := execAll(tx, do(`INSERT INTO ai_usage (tenant_id, analysis_id, step, model, audio_seconds, tokens_in, tokens_out, cost_usd)
				VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, tenantID, analysisID, r.Step, r.Model, r.AudioSeconds, r.TokensIn, r.TokensOut, r.CostUSD)); err != nil {
				return err
			}
		}
		return nil
	})
}

func (p Postgres) Usage(tenantID string, since time.Time) (UsageTotal, error) {
	var t UsageTotal
	err := p.DB.QueryRow(`SELECT COALESCE(SUM(audio_seconds),0), COALESCE(SUM(tokens_in),0), COALESCE(SUM(tokens_out),0), COALESCE(SUM(cost_usd),0)
		FROM ai_usage WHERE tenant_id=$1 AND created_at >= $2`, tenantID, since).Scan(&t.AudioSeconds, &t.TokensIn, &t.TokensOut, &t.CostUSD)
	return t, err
}

func (p Postgres) GetSettings(tenantID string) (Settings, error) {
	var s Settings
	err := p.DB.QueryRow(`SELECT monthly_budget_usd, retention_days, min_duration_sec FROM ai_settings WHERE tenant_id=$1`, tenantID).
		Scan(&s.MonthlyBudgetUSD, &s.RetentionDays, &s.MinDurationSec)
	if errors.Is(err, sql.ErrNoRows) {
		return DefaultSettings(), nil
	}
	return s, err
}

func (p Postgres) SaveSettings(tenantID string, s Settings) error {
	_, err := p.DB.Exec(`INSERT INTO ai_settings (tenant_id, monthly_budget_usd, retention_days, min_duration_sec) VALUES ($1,$2,$3,$4)
		ON CONFLICT (tenant_id) DO UPDATE SET monthly_budget_usd=EXCLUDED.monthly_budget_usd, retention_days=EXCLUDED.retention_days,
		min_duration_sec=EXCLUDED.min_duration_sec, updated_at=NOW()`, tenantID, s.MonthlyBudgetUSD, s.RetentionDays, s.MinDurationSec)
	return err
}

func (p Postgres) Profiles(tenantID string) ([]profile.Profile, error) {
	rows, err := p.DB.Query(`SELECT DISTINCT ON (id) id, version, is_default, body, updated_at FROM ai_profiles WHERE tenant_id=$1 ORDER BY id, version DESC`, tenantID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []profile.Profile
	for rows.Next() {
		var x profile.Profile
		var id string
		var version int
		var def bool
		var body []byte
		var at time.Time
		if err := rows.Scan(&id, &version, &def, &body, &at); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(body, &x); err != nil {
			return nil, err
		}
		x.ID, x.Version, x.IsDefault, x.UpdatedAt = id, version, def, at
		out = append(out, x)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return withBuiltin(out), nil
}

func (p Postgres) Profile(tenantID, id string) (profile.Profile, error) {
	ps, err := p.Profiles(tenantID)
	if err != nil {
		return profile.Profile{}, err
	}
	return pick(ps, id)
}

func (p Postgres) SaveProfile(tenantID string, x profile.Profile) (profile.Profile, error) {
	first := 1
	if x.ID == profile.DefaultID {
		first = 2 // phiên bản 1 là hồ sơ chung có sẵn
	}
	err := p.tx(func(tx *sql.Tx) error {
		if x.IsDefault {
			if err := execAll(tx, do(`UPDATE ai_profiles SET is_default=FALSE WHERE tenant_id=$1`, tenantID)); err != nil {
				return err
			}
		}
		return tx.QueryRow(`INSERT INTO ai_profiles (tenant_id, id, version, is_default, body)
			SELECT $1, $2, COALESCE(MAX(version)+1, $3), $4, $5::jsonb FROM ai_profiles WHERE tenant_id=$1 AND id=$2
			RETURNING version, updated_at`, tenantID, x.ID, first, x.IsDefault, toJSON(x)).Scan(&x.Version, &x.UpdatedAt)
	})
	return x, err
}

func (p Postgres) DeleteProfile(tenantID, id string) error {
	x, err := p.Profile(tenantID, id)
	if err != nil {
		return err
	}
	if x.IsDefault || id == profile.DefaultID {
		return ErrProfileDefault
	}
	_, err = p.DB.Exec(`DELETE FROM ai_profiles WHERE tenant_id=$1 AND id=$2`, tenantID, id)
	return err
}
