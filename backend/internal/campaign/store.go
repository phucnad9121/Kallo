package campaign

import (
	"sort"
	"sync"
	"time"
)

// preferWindow: hẹn gọi lại ưu tiên đúng nhân viên đã hẹn; quá hạn này thì ai rảnh cũng nhận.
const preferWindow = 15 * time.Minute

// Store lưu chiến dịch và danh sách khách.
type Store interface {
	SaveCampaign(c Campaign) error // tạo mới hoặc ghi đè cấu hình (kể cả trạng thái)
	SetStatus(tenantID, id, status string) error
	DeleteCampaign(tenantID, id string) error
	GetCampaign(tenantID, id string) (Campaign, error)
	ListCampaigns(tenantID string) ([]Campaign, error)
	RunningCampaigns() ([]Campaign, error)
	Stats(campaignID string) (Stats, error)

	// AddContacts bỏ qua số đã có trong chiến dịch, trả số khách thêm được.
	AddContacts(contacts []Contact) (int, error)
	ListContacts(tenantID, campaignID, status string, page, size int) ([]Contact, int, error)
	// AgentContacts trả các khách nhân viên vừa được gọi tới, mới nhất trước.
	AgentContacts(tenantID, agent string, limit int) ([]Contact, error)
	GetContact(tenantID, id string) (Contact, error)
	ContactByLinkedID(linkedID string) (Contact, error)
	InFlight() ([]Contact, error)
	// DoNotCall: khách đã yêu cầu không gọi trong bất kỳ chiến dịch nào của tenant.
	DoNotCall(tenantID, phone string) (bool, error)
	// Claim giữ chỗ khách kế tiếp cho nhân viên (pending/callback đã tới giờ -> ringing), không trùng khi gọi song song.
	Claim(campaignID, agent, linkedID string, now time.Time) (Contact, error)
	// UpdateContact ghi cả bản ghi nếu trạng thái hiện tại vẫn là expect; false nếu đã đổi.
	UpdateContact(c Contact, expect string) (bool, error)
}

// MemoryStore dùng cho test và khi không cấu hình Postgres.
type MemoryStore struct {
	mu        sync.Mutex
	campaigns map[string]Campaign
	contacts  []*Contact
}

func NewMemoryStore() *MemoryStore { return &MemoryStore{campaigns: map[string]Campaign{}} }

func (m *MemoryStore) SaveCampaign(c Campaign) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.campaigns[c.ID] = c
	return nil
}

func (m *MemoryStore) get(tenantID, id string) (Campaign, error) {
	c, ok := m.campaigns[id]
	if !ok || c.TenantID != tenantID {
		return Campaign{}, ErrNotFound
	}
	return c, nil
}

func (m *MemoryStore) SetStatus(tenantID, id, status string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, err := m.get(tenantID, id)
	if err != nil {
		return err
	}
	c.Status = status
	m.campaigns[id] = c
	return nil
}

func (m *MemoryStore) DeleteCampaign(tenantID, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, err := m.get(tenantID, id); err != nil {
		return err
	}
	delete(m.campaigns, id)
	kept := m.contacts[:0]
	for _, c := range m.contacts {
		if c.CampaignID != id {
			kept = append(kept, c)
		}
	}
	m.contacts = kept
	return nil
}

func (m *MemoryStore) GetCampaign(tenantID, id string) (Campaign, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.get(tenantID, id)
}

func (m *MemoryStore) filter(keep func(Campaign) bool) []Campaign {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Campaign{}
	for _, c := range m.campaigns {
		if keep(c) {
			out = append(out, c)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.After(out[j].CreatedAt) })
	return out
}

func (m *MemoryStore) ListCampaigns(tenantID string) ([]Campaign, error) {
	return m.filter(func(c Campaign) bool { return c.TenantID == tenantID }), nil
}

func (m *MemoryStore) RunningCampaigns() ([]Campaign, error) {
	return m.filter(func(c Campaign) bool { return c.Status == Running }), nil
}

func (m *MemoryStore) Stats(campaignID string) (Stats, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var s Stats
	for _, c := range m.contacts {
		if c.CampaignID != campaignID {
			continue
		}
		s.Total++
		s.Dials += c.Dials
		if c.Dials > 0 {
			s.Dialed++
		}
		if c.ConnectedAt != nil {
			s.Connected++
		}
		switch c.Status {
		case Pending:
			s.Pending++
		case Ringing, Dialing:
			s.InProgress++
		case Answered:
			s.Answered++
		case Callback:
			s.Callback++
		case Unreachable:
			s.Unreachable++
		case Blocked:
			s.Blocked++
		}
	}
	return s, nil
}

func (m *MemoryStore) AddContacts(contacts []Contact) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	seen := map[string]bool{}
	for _, c := range m.contacts {
		seen[c.CampaignID+"/"+c.Phone] = true
	}
	n := 0
	for _, c := range contacts {
		if k := c.CampaignID + "/" + c.Phone; !seen[k] {
			seen[k] = true
			c := c
			m.contacts = append(m.contacts, &c)
			n++
		}
	}
	return n, nil
}

func (m *MemoryStore) pick(keep func(*Contact) bool) []Contact {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Contact{}
	for _, c := range m.contacts {
		if keep(c) {
			out = append(out, *c)
		}
	}
	return out
}

func (m *MemoryStore) ListContacts(tenantID, campaignID, status string, page, size int) ([]Contact, int, error) {
	all := m.pick(func(c *Contact) bool {
		return c.TenantID == tenantID && c.CampaignID == campaignID && (status == "" || c.Status == status)
	})
	from := min((page-1)*size, len(all))
	return all[from:min(from+size, len(all))], len(all), nil
}

func (m *MemoryStore) AgentContacts(tenantID, agent string, limit int) ([]Contact, error) {
	all := m.pick(func(c *Contact) bool { return c.TenantID == tenantID && c.Agent == agent && c.LastDialAt != nil })
	sort.Slice(all, func(i, j int) bool { return all[i].LastDialAt.After(*all[j].LastDialAt) })
	return all[:min(limit, len(all))], nil
}

func one(list []Contact) (Contact, error) {
	if len(list) == 0 {
		return Contact{}, ErrNotFound
	}
	return list[0], nil
}

func (m *MemoryStore) GetContact(tenantID, id string) (Contact, error) {
	return one(m.pick(func(c *Contact) bool { return c.TenantID == tenantID && c.ID == id }))
}

func (m *MemoryStore) ContactByLinkedID(linkedID string) (Contact, error) {
	return one(m.pick(func(c *Contact) bool { return linkedID != "" && c.LinkedID == linkedID }))
}

func (m *MemoryStore) InFlight() ([]Contact, error) {
	return m.pick(func(c *Contact) bool { return c.Status == Ringing || c.Status == Dialing }), nil
}

func (m *MemoryStore) DoNotCall(tenantID, phone string) (bool, error) {
	return len(m.pick(func(c *Contact) bool { return c.TenantID == tenantID && c.Phone == phone && c.Outcome == "dnc" })) > 0, nil
}

func (m *MemoryStore) Claim(campaignID, agent, linkedID string, now time.Time) (Contact, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.campaigns[campaignID].Status != Running {
		return Contact{}, ErrNotFound
	}
	var best *Contact
	for _, c := range m.contacts {
		if c.CampaignID != campaignID || (c.Status != Pending && c.Status != Callback) || c.NextAt.After(now) {
			continue
		}
		if c.PreferAgent != "" && c.PreferAgent != agent && c.NextAt.After(now.Add(-preferWindow)) {
			continue
		}
		// Khách đã hẹn được gọi trước, rồi tới khách chờ lâu nhất.
		if best == nil || (c.Status == Callback && best.Status != Callback) ||
			(c.Status == best.Status && c.NextAt.Before(best.NextAt)) {
			best = c
		}
	}
	if best == nil {
		return Contact{}, ErrNotFound
	}
	best.Status, best.Agent, best.LinkedID = Ringing, agent, linkedID
	at := now
	best.LastDialAt = &at
	return *best, nil
}

func (m *MemoryStore) UpdateContact(c Contact, expect string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, cur := range m.contacts {
		if cur.ID == c.ID {
			if cur.Status != expect || cur.TenantID != c.TenantID {
				return false, nil
			}
			*cur = c
			return true, nil
		}
	}
	return false, ErrNotFound
}
