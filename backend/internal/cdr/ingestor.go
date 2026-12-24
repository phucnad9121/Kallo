package cdr

import (
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

// Ingestor nhận sự kiện CallEnded và lưu vào kho CDR (chống ghi trùng theo linked_id).
type Ingestor struct {
	store repository.Store
}

func NewIngestor(store repository.Store) *Ingestor {
	return &Ingestor{store: store}
}

func (i *Ingestor) SaveFromCallEnded(tenantID string, ev contracts.CallEnded) (bool, error) {
	endedAt, err := time.Parse(time.RFC3339, ev.EndedAt)
	if err != nil {
		endedAt = time.Now().UTC()
	}
	return i.store.UpsertCallLog(domain.CallLog{
		ID:            "call-" + ev.LinkedId,
		TenantID:      tenantID,
		LinkedID:      ev.LinkedId,
		Direction:     ev.Direction,
		Caller:        ev.Caller,
		Callee:        ev.Callee,
		AgentID:       ev.AgentExt,
		SipCallID:     ev.SipCallId,
		QueueID:       ev.Queue,
		Disposition:   ev.Disposition,
		Duration:      ev.Duration,
		Billsec:       ev.Billsec,
		RecordingPath: ev.RecordingPath,
		EndedAt:       endedAt,
	})
}
