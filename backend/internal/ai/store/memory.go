package store

import (
	"sort"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
)

type memJob struct {
	Job
	status   string
	runAt    time.Time
	until    time.Time
	notified bool
}

type memUsage struct {
	tenant string
	at     time.Time
	usage.Record
}

// Memory cài đặt Store trong bộ nhớ, cùng hành vi với Postgres.
type Memory struct {
	Now func() time.Time

	mu       sync.Mutex
	rows     map[string]*model.Analysis
	parts    map[string]map[string][]transcribe.Utterance
	values   map[string][]sensitive.Value
	jobs     []*memJob
	usage    []memUsage
	settings map[string]Settings
	profiles map[string][]profile.Profile
}

func NewMemory() *Memory {
	return &Memory{
		Now: func() time.Time { return time.Now().UTC() }, rows: map[string]*model.Analysis{}, parts: map[string]map[string][]transcribe.Utterance{},
		values: map[string][]sensitive.Value{}, settings: map[string]Settings{}, profiles: map[string][]profile.Profile{},
	}
}

func (m *Memory) enqueue(a *model.Analysis, step string) {
	m.jobs = append(m.jobs, &memJob{Job: Job{ID: int64(len(m.jobs) + 1), TenantID: a.TenantID, AnalysisID: a.ID, FromStep: step}, status: "queued", runAt: m.Now()})
}

func (m *Memory) Create(a model.Analysis, given []transcribe.Utterance) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	a.Status, a.CreatedAt = model.StatusPending, m.Now()
	m.rows[a.ID] = &a
	m.parts[a.ID] = map[string][]transcribe.Utterance{}
	if given != nil {
		m.parts[a.ID][givenPart] = given
	}
	m.enqueue(&a, model.StepTranscribe)
	return nil
}

func (m *Memory) find(tenantID, id string) (*model.Analysis, error) {
	if a, ok := m.rows[id]; ok && a.TenantID == tenantID {
		return a, nil
	}
	return nil, ErrNotFound
}

func (m *Memory) Get(tenantID, id string) (model.Analysis, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	a, err := m.find(tenantID, id)
	if err != nil {
		return model.Analysis{}, err
	}
	return *a, nil
}

func (m *Memory) GetByCall(tenantID, callID string) (model.Analysis, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, a := range m.rows {
		if a.TenantID == tenantID && a.CallID == callID && callID != "" {
			return *a, nil
		}
	}
	return model.Analysis{}, ErrNotFound
}

func (m *Memory) List(f Filter) ([]model.Analysis, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []model.Analysis
	for _, a := range m.rows {
		if a.TenantID != f.TenantID || !f.Since.IsZero() && a.OccurredAt.Before(f.Since) || !f.Until.IsZero() && !a.OccurredAt.Before(f.Until) ||
			f.AgentID != "" && a.AgentID != f.AgentID || f.Status != "" && a.Status != f.Status || f.Source != "" && a.Source != f.Source ||
			f.ExternalRef != "" && a.ExternalRef != f.ExternalRef || !f.Match(*a) {
			continue
		}
		c := *a
		c.Segments = nil
		out = append(out, c)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].OccurredAt.After(out[j].OccurredAt) })
	return out[:min(len(out), MaxListed)], nil
}

func (m *Memory) Requeue(tenantID, id, fromStep, profileID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	a, err := m.find(tenantID, id)
	if err != nil {
		return err
	}
	for _, j := range m.jobs {
		if j.AnalysisID == id && (j.status == "queued" || j.status == "running") {
			return ErrBusy
		}
	}
	a.Status, a.Step, a.Error, a.ErrorCode = model.StatusPending, "", "", ""
	if profileID != "" {
		a.ProfileID = profileID
	}
	m.enqueue(a, fromStep)
	return nil
}

func (m *Memory) SaveReview(tenantID, id string, r *model.Review) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	a, err := m.find(tenantID, id)
	if err == nil {
		a.Review = r
	}
	return err
}

func (m *Memory) PersonalValues(tenantID, id string) ([]sensitive.Value, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, err := m.find(tenantID, id); err != nil {
		return nil, err
	}
	return m.values[id], nil
}

func (m *Memory) Delete(tenantID, id string) (model.Analysis, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	a, err := m.find(tenantID, id)
	if err != nil {
		return model.Analysis{}, err
	}
	delete(m.rows, id)
	delete(m.parts, id)
	delete(m.values, id)
	for _, j := range m.jobs {
		if j.AnalysisID == id {
			j.status = "deleted"
		}
	}
	return *a, nil
}

func (m *Memory) Expired(now time.Time) ([]model.Analysis, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []model.Analysis
	for _, a := range m.rows {
		if d := m.settings[a.TenantID].RetentionDays; d > 0 && a.OccurredAt.Before(now.AddDate(0, 0, -d)) {
			out = append(out, *a)
		}
	}
	return out, nil
}

func (m *Memory) Claim(worker string, lease time.Duration) (*Job, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := m.Now()
	for _, j := range m.jobs {
		if j.status == "queued" && !j.runAt.After(now) || j.status == "running" && j.until.Before(now) {
			j.status, j.Worker, j.until = "running", worker, now.Add(lease)
			j.Attempts++
			m.rows[j.AnalysisID].Status = model.StatusProcessing
			out := j.Job
			return &out, nil
		}
	}
	return nil, nil
}

// held trả việc nếu worker này vẫn đang giữ.
func (m *Memory) held(j Job) (*memJob, *model.Analysis, error) {
	for _, x := range m.jobs {
		if x.ID == j.ID && x.status == "running" && x.Worker == j.Worker && x.Attempts == j.Attempts {
			return x, m.rows[j.AnalysisID], nil
		}
	}
	return nil, nil, ErrLostLease
}

func (m *Memory) withJob(j Job, fn func(*memJob, *model.Analysis)) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	x, a, err := m.held(j)
	if err == nil {
		fn(x, a)
	}
	return err
}

func (m *Memory) Extend(j Job, lease time.Duration) error {
	return m.withJob(j, func(x *memJob, _ *model.Analysis) { x.until = m.Now().Add(lease) })
}

func (m *Memory) Parts(j Job) (out map[string][]transcribe.Utterance, err error) {
	err = m.withJob(j, func(*memJob, *model.Analysis) {
		out = map[string][]transcribe.Utterance{}
		for k, v := range m.parts[j.AnalysisID] {
			out[k] = v
		}
	})
	return out, err
}

func (m *Memory) SavePart(j Job, key string, us []transcribe.Utterance) error {
	return m.withJob(j, func(*memJob, *model.Analysis) {
		if m.parts[j.AnalysisID] == nil {
			m.parts[j.AnalysisID] = map[string][]transcribe.Utterance{}
		}
		m.parts[j.AnalysisID][key] = us
	})
}

func (m *Memory) SaveTranscript(j Job, segs []model.Segment, values []sensitive.Value, duration float64, redacted bool) error {
	return m.withJob(j, func(x *memJob, a *model.Analysis) {
		a.Segments, a.DurationSec, a.Redacted, a.Step = segs, duration, redacted, model.StepAnalyze
		m.values[a.ID] = values
		delete(m.parts, a.ID)
		x.FromStep = model.StepAnalyze
	})
}

func (m *Memory) Complete(j Job, f model.Findings, p model.ProfileRef) error {
	return m.withJob(j, func(x *memJob, a *model.Analysis) {
		now := m.Now()
		a.Status, a.Step, a.Error, a.ErrorCode, a.Findings, a.CompletedAt = model.StatusDone, "", "", "", &f, &now
		a.ProfileID, a.ProfileVersion = p.ID, p.Version
		x.status = "done"
	})
}

func (m *Memory) Retry(j Job, at time.Time, reason string) error {
	return m.withJob(j, func(x *memJob, a *model.Analysis) {
		x.status, x.runAt = "queued", at
		a.Status, a.Error = model.StatusPending, reason
	})
}

func (m *Memory) Fail(j Job, code, reason string) error {
	return m.withJob(j, func(x *memJob, a *model.Analysis) {
		x.status = "failed"
		a.Status, a.ErrorCode, a.Error = model.StatusFailed, code, reason
	})
}

func (m *Memory) Release(j Job) error {
	return m.withJob(j, func(x *memJob, a *model.Analysis) {
		x.status, x.runAt = "queued", m.Now()
		x.Attempts--
		a.Status = model.StatusPending
	})
}

func (m *Memory) Unnotified(limit int) ([]Finished, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Finished
	for _, j := range m.jobs {
		if (j.status == "done" || j.status == "failed") && !j.notified && len(out) < limit {
			out = append(out, Finished{j.ID, j.TenantID, j.AnalysisID})
		}
	}
	return out, nil
}

func (m *Memory) MarkNotified(id int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, j := range m.jobs {
		if j.ID == id {
			j.notified = true
		}
	}
	return nil
}

func (m *Memory) AddUsage(tenantID, _ string, rs []usage.Record) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, r := range rs {
		m.usage = append(m.usage, memUsage{tenantID, m.Now(), r})
	}
	return nil
}

func (m *Memory) Usage(tenantID string, since time.Time) (UsageTotal, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var t UsageTotal
	for _, u := range m.usage {
		if u.tenant == tenantID && !u.at.Before(since) {
			t.AudioSeconds += u.AudioSeconds
			t.TokensIn += int64(u.TokensIn)
			t.TokensOut += int64(u.TokensOut)
			t.CostUSD += u.CostUSD
		}
	}
	return t, nil
}

func (m *Memory) GetSettings(tenantID string) (Settings, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if s, ok := m.settings[tenantID]; ok {
		return s, nil
	}
	return DefaultSettings(), nil
}

func (m *Memory) SaveSettings(tenantID string, s Settings) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.settings[tenantID] = s
	return nil
}

func (m *Memory) Profiles(tenantID string) ([]profile.Profile, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return withBuiltin(append([]profile.Profile(nil), m.profiles[tenantID]...)), nil
}

func (m *Memory) Profile(tenantID, id string) (profile.Profile, error) {
	ps, _ := m.Profiles(tenantID)
	return pick(ps, id)
}

func (m *Memory) SaveProfile(tenantID string, p profile.Profile) (profile.Profile, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	list := m.profiles[tenantID]
	p.Version, p.UpdatedAt = 1, m.Now()
	if p.ID == profile.DefaultID {
		p.Version = 2 // phiên bản 1 là hồ sơ chung có sẵn
	}
	at := -1
	for i := range list {
		if list[i].ID == p.ID {
			p.Version, at = list[i].Version+1, i
		}
		if p.IsDefault {
			list[i].IsDefault = false
		}
	}
	if at >= 0 {
		list[at] = p
	} else {
		list = append(list, p)
	}
	m.profiles[tenantID] = list
	return p, nil
}

func (m *Memory) DeleteProfile(tenantID, id string) error {
	p, err := m.Profile(tenantID, id)
	if err != nil {
		return err
	}
	if p.IsDefault || id == profile.DefaultID {
		return ErrProfileDefault
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	kept := m.profiles[tenantID][:0]
	for _, x := range m.profiles[tenantID] {
		if x.ID != id {
			kept = append(kept, x)
		}
	}
	m.profiles[tenantID] = kept
	return nil
}
