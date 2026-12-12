package realtime

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

type trackedAgent struct {
	tenantID  string
	agentID   string
	extension string
	last      contracts.AgentPresence
}

// PresenceService quản lý trạng thái agent trong Redis kèm TTL và phát sự kiện agent.status.
type PresenceService struct {
	kv     KVStore
	bridge *EventBridge
	ttl    time.Duration

	mu      sync.Mutex
	tracked map[string]trackedAgent
}

func NewPresenceService(kv KVStore, bridge *EventBridge, ttl time.Duration) *PresenceService {
	if ttl <= 0 {
		ttl = 30 * time.Second
	}
	return &PresenceService{
		kv:      kv,
		bridge:  bridge,
		ttl:     ttl,
		tracked: make(map[string]trackedAgent),
	}
}

func presenceKey(tenantID, agentID string) string {
	return fmt.Sprintf("presence:%s:%s", tenantID, agentID)
}

// SetStatus ghi trạng thái agent vào Redis kèm TTL và phát sự kiện agent.status.
func (p *PresenceService) SetStatus(ctx context.Context, tenantID string, state contracts.AgentPresence) error {
	key := presenceKey(tenantID, state.AgentId)
	if state.Status == "offline" {
		_ = p.kv.Del(ctx, key)
		p.mu.Lock()
		delete(p.tracked, key)
		p.mu.Unlock()
	} else {
		raw, err := json.Marshal(state)
		if err != nil {
			return err
		}
		if err := p.kv.SetEX(ctx, key, string(raw), p.ttl); err != nil {
			return err
		}
		p.mu.Lock()
		p.tracked[key] = trackedAgent{
			tenantID:  tenantID,
			agentID:   state.AgentId,
			extension: state.Extension,
			last:      state,
		}
		p.mu.Unlock()
	}
	if p.bridge != nil {
		return p.bridge.PublishPresence(tenantID, state)
	}
	return nil
}

// GetStatus đọc trạng thái hiện tại từ Redis; nếu key hết hạn hoặc không tồn tại trả về offline.
func (p *PresenceService) GetStatus(ctx context.Context, tenantID, agentID, ext string) contracts.AgentPresence {
	raw, err := p.kv.Get(ctx, presenceKey(tenantID, agentID))
	if err != nil {
		return contracts.AgentPresence{AgentId: agentID, Extension: ext, Status: "offline"}
	}
	var st contracts.AgentPresence
	if json.Unmarshal([]byte(raw), &st) != nil {
		return contracts.AgentPresence{AgentId: agentID, Extension: ext, Status: "offline"}
	}
	return st
}

// SweepExpired quét các agent đã mất heartbeat (hết TTL trong Redis) và phát sự kiện chuyển sang offline.
func (p *PresenceService) SweepExpired(ctx context.Context) int {
	p.mu.Lock()
	snapshot := make(map[string]trackedAgent, len(p.tracked))
	for k, v := range p.tracked {
		snapshot[k] = v
	}
	p.mu.Unlock()

	expired := 0
	for key, item := range snapshot {
		if _, err := p.kv.Get(ctx, key); errors.Is(err, ErrKeyNotFound) {
			expired++
			p.mu.Lock()
			delete(p.tracked, key)
			p.mu.Unlock()
			if p.bridge != nil {
				_ = p.bridge.PublishPresence(item.tenantID, contracts.AgentPresence{
					AgentId:   item.agentID,
					Extension: item.extension,
					Status:    "offline",
				})
			}
		}
	}
	return expired
}
