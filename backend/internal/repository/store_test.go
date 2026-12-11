package repository

import (
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

func TestMemoryStoreCRUDAndDedup(t *testing.T) {
	st := NewMemoryStore()
	ext := domain.Extension{ID: "e1", TenantID: "t1", Number: "104", DisplayName: "Ext 104", Active: true}
	if err := st.CreateExtension(ext); err != nil {
		t.Fatalf("CreateExtension: %v", err)
	}
	if err := st.CreateExtension(ext); err != ErrConflict {
		t.Fatalf("expected ErrConflict, got %v", err)
	}
	if got := st.ListExtensions("t1"); len(got) != 1 {
		t.Fatalf("ListExtensions len = %d, want 1", len(got))
	}

	c := domain.CallLog{ID: "c1", TenantID: "t1", LinkedID: "lnk-1", Caller: "101", Callee: "102", Disposition: "ANSWERED"}
	created1, _ := st.UpsertCallLog(c)
	created2, _ := st.UpsertCallLog(c)
	if !created1 || created2 {
		t.Fatalf("expected dedup by linked_id: created1=%v created2=%v", created1, created2)
	}
}
