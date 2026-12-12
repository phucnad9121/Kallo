package ai

import (
	"fmt"
	"sort"
	"strings"
)

// MergeDualChannel ghép các đoạn transcript từ file ghi âm 2 chiều (-in.wav và -out.wav)
// theo đúng mốc thời gian Start và gắn nhãn người nói ("Khách" / "Agent").
func MergeDualChannel(customerSegs, agentSegs []Segment) []Segment {
	merged := make([]Segment, 0, len(customerSegs)+len(agentSegs))
	for _, s := range customerSegs {
		if strings.TrimSpace(s.Text) == "" {
			continue
		}
		s.Speaker = "Khách"
		merged = append(merged, s)
	}
	for _, s := range agentSegs {
		if strings.TrimSpace(s.Text) == "" {
			continue
		}
		s.Speaker = "Agent"
		merged = append(merged, s)
	}
	sort.SliceStable(merged, func(i, j int) bool {
		if merged[i].Start == merged[j].Start {
			return merged[i].End < merged[j].End
		}
		return merged[i].Start < merged[j].Start
	})
	return merged
}

// FormatDialogue chuyển danh sách đoạn đã gắn nhãn thành kịch bản hội thoại đưa vào LLM.
func FormatDialogue(segments []Segment) string {
	var b strings.Builder
	for _, s := range segments {
		speaker := s.Speaker
		if speaker == "" {
			speaker = "Người nói"
		}
		fmt.Fprintf(&b, "[%.1fs] %s: %s\n", s.Start, speaker, strings.TrimSpace(s.Text))
	}
	return strings.TrimSpace(b.String())
}
