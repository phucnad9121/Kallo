package cdr

import (
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestIngestorDedupByLinkedID(t *testing.T) {
	st := repository.NewMemoryStore()
	ing := NewIngestor(st)

	ev := contracts.CallEnded{
		LinkedId:    "1733900001.1",
		Direction:   "internal",
		Caller:      "101",
		Callee:      "102",
		AgentExt:    "102",
		Disposition: "ANSWERED",
		Duration:    15,
		Billsec:     12,
		EndedAt:     "2026-12-11T10:00:00Z",
	}

	c1, err := ing.SaveFromCallEnded("default", ev)
	if err != nil || !c1 {
		t.Fatalf("first save failed: created=%v err=%v", c1, err)
	}
	c2, err := ing.SaveFromCallEnded("default", ev)
	if err != nil || c2 {
		t.Fatalf("second save should be deduped: created=%v err=%v", c2, err)
	}

	items, total := st.ListCallLogs(domain.CallFilter{TenantID: "default"})
	if total != 1 || len(items) != 1 {
		t.Fatalf("expected exactly 1 CDR row, got total=%d len=%d", total, len(items))
	}
}
