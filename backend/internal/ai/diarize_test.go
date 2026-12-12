package ai

import (
	"strings"
	"testing"
)

func TestMergeDualChannelOrderingAndLabels(t *testing.T) {
	customer := []Segment{
		{Start: 0.5, End: 2.0, Text: "Alo cho mình hỏi giá gói tổng đài"},
		{Start: 5.2, End: 7.0, Text: "Cảm ơn bạn nhiều"},
	}
	agent := []Segment{
		{Start: 2.1, End: 5.0, Text: "Dạ bên em có gói từ 500 nghìn một tháng ạ"},
	}

	merged := MergeDualChannel(customer, agent)
	if len(merged) != 3 {
		t.Fatalf("expected 3 segments, got %d", len(merged))
	}
	if merged[0].Speaker != "Khách" || merged[1].Speaker != "Agent" || merged[2].Speaker != "Khách" {
		t.Fatalf("unexpected speaker order: %+v", merged)
	}

	dialogue := FormatDialogue(merged)
	if !strings.Contains(dialogue, "[2.1s] Agent: Dạ bên em") {
		t.Fatalf("unexpected formatted dialogue:\n%s", dialogue)
	}
}
