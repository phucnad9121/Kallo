package realtime

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ami"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/video"
)

// EventBridge chuyển sự kiện miền thành gói tin WebSocket đúng contracts/events.schema.json và đẩy vào Hub.
type EventBridge struct {
	hub *Hub
	now func() time.Time
}

func NewEventBridge(hub *Hub) *EventBridge {
	return &EventBridge{
		hub: hub,
		now: func() time.Time { return time.Now().UTC() },
	}
}

// PublishDomainEvent đóng gói sự kiện cuộc gọi từ CallTracker và phát tới phòng của tenantID.
func (b *EventBridge) PublishDomainEvent(tenantID string, ev ami.DomainEvent) error {
	switch ev.Type {
	case "call.ringing", "call.answered", "call.ended":
		return b.publish(tenantID, ev.Type, ev.Payload)
	default:
		return fmt.Errorf("unsupported domain event type: %s", ev.Type)
	}
}

// PublishPresence phát sự kiện agent.status đúng schema.
func (b *EventBridge) PublishPresence(tenantID string, p contracts.AgentPresence) error {
	return b.publish(tenantID, "agent.status", p)
}

// PublishAIDone phát sự kiện call.ai_done đúng schema.
func (b *EventBridge) PublishAIDone(tenantID string, d contracts.CallAIDone) error {
	return b.publish(tenantID, "call.ai_done", d)
}

// PublishVideoUpdated phát video.updated. Cả tenant nhận được nên không kèm tên khách.
func (b *EventBridge) PublishVideoUpdated(tenantID string, c video.Call) error {
	return b.publish(tenantID, "video.updated", contracts.VideoUpdated{
		CallId: c.ID, OwnerUserId: c.CreatedBy, Status: c.Status,
		AgentPresent: c.AgentPresent(), GuestPresent: c.GuestPresent(),
	})
}

func (b *EventBridge) publish(tenantID, eventType string, payload any) error {
	env := contracts.EventEnvelope{
		Type:      eventType,
		TenantID:  tenantID,
		Timestamp: b.now().Format(time.RFC3339),
		Payload:   payload,
	}
	raw, err := json.Marshal(env)
	if err != nil {
		return err
	}
	b.hub.Broadcast(tenantID, raw)
	return nil
}
