package ai

import (
	"errors"
	"sync"
)

var ErrInsightNotFound = errors.New("insight not found")

type Segment struct {
	Start   float64 `json:"start"`
	End     float64 `json:"end"`
	Speaker string  `json:"speaker,omitempty"` // Agent | Khách
	Text    string  `json:"text"`
}

type Insight struct {
	CallID         string    `json:"call_id"`
	TenantID       string    `json:"tenant_id"`
	Status         string    `json:"status"` // pending | processing | done | failed
	Transcript     string    `json:"transcript,omitempty"`
	Segments       []Segment `json:"segments,omitempty"`
	Summary        string    `json:"summary,omitempty"`
	CustomerIntent string    `json:"customer_intent,omitempty"`
	Sentiment      string    `json:"sentiment,omitempty"` // positive | neutral | negative
	Topics         []string  `json:"topics,omitempty"`
	ActionItems    []string  `json:"action_items,omitempty"`
	AgentScore     float64   `json:"agent_score,omitempty"`
	AgentFeedback  string    `json:"agent_feedback,omitempty"`
	Error          string    `json:"error,omitempty"`
	Attempts       int       `json:"attempts"`
}

type InsightStore interface {
	Save(ins Insight) error
	Get(callID string) (Insight, error)
}

type MemoryInsightStore struct {
	mu   sync.RWMutex
	data map[string]Insight
}

func NewMemoryInsightStore() *MemoryInsightStore {
	return &MemoryInsightStore{data: make(map[string]Insight)}
}

func (m *MemoryInsightStore) Save(ins Insight) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.data[ins.CallID] = ins
	return nil
}

func (m *MemoryInsightStore) Get(callID string) (Insight, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	v, ok := m.data[callID]
	if !ok {
		return Insight{}, ErrInsightNotFound
	}
	return v, nil
}
