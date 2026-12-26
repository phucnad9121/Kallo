package evaluate

import (
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
)

func TestGrade(t *testing.T) {
	s := Sample{Name: "x", Values: []Value{{"money", "6500000"}, {"phone", "0903456281"}}}
	s.Turns = append(s.Turns, struct {
		Speaker string `json:"speaker"`
		Text    string `json:"text"`
	}{"customer", "Chị muốn trị mụn, giảm mười phần trăm nhé."})
	s.Expect.Alerts, s.Expect.Pass = &[]string{"customer_upset"}, []string{"greeting"}
	got := Grade(s, model.Result{Status: "done",
		Segments: []model.Segment{{Speaker: "customer", Text: "chị muốn chị mụn giảm 10% nhé"}},
		Findings: model.Findings{
			Entities:  []model.Entity{{Type: "money", Value: "6500000", Status: "verified"}, {Type: "money", Value: "9000", Status: "verified"}, {Type: "phone", Value: "090345628", Status: "needs_review"}},
			Alerts:    []model.Alert{{Type: "churn_risk"}},
			Scorecard: []model.Criterion{{Key: "greeting", Result: "fail"}},
		}})
	if got.Words != 6 || got.WordErrors != 1 || got.Found != 1 || got.Unflagged != 1 || got.Flagged != 1 || got.AlertsFound != 0 || got.AlertsExtra != 1 || got.CriteriaWrong != 1 {
		t.Fatalf("got %+v", got)
	}
	if g := Grade(s, model.Result{Status: "failed"}); g.Failed != 1 || g.Words != 0 {
		t.Fatalf("got %+v", g)
	}
	// Chép lời xong nhưng LLM hỏng: vẫn có tỷ lệ sai từ.
	if g := Grade(s, model.Result{Status: "failed", Segments: []model.Segment{{Speaker: "customer", Text: "chị muốn trị mụn"}}}); g.Failed != 1 || g.Words != 6 || g.WordErrors != 2 {
		t.Fatalf("got %+v", g)
	}
}
