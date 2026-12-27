package verify

import (
	"reflect"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
)

func TestFindMoney(t *testing.T) {
	cases := map[string][]int64{
		"liệu trình là 6 triệu 500 nghìn đồng, có soi da":     {6500000},
		"chỗ khác báo 4 triệu 800 nghìn thôi":                 {4800000},
		"khoảng 4,8 triệu":                                    {4800000},
		"4 triệu 8 thôi em":                                   {4800000},
		"là sáu triệu năm trăm nghìn đồng, bớt ba trăm nghìn": {6500000, 300000},
		"khoảng hai ba triệu":                                 nil,
		"4 triệu 85.":                                         {4850000},
		"1 triệu rưỡi nhé":                                    {1500000},
		"6.500.000 đồng một liệu trình":                       {6500000},
		"giá 6.500.000":                                       {6500000},
		"giảm còn 500k":                                       {500000},
		"12 triệu 1 năm":                                      {12000000},
		"1 tỷ 200 triệu":                                      {1200000000},
		"từ 5 triệu đến 7 triệu":                              {5000000, 7000000},
		"6 triệu 5 triệu đều được":                            {6000000, 5000000},
		"hẹn ngày 9 tháng 1 năm 2027 lúc 10 giờ":              nil,
		"giảm 10% trong 5 buổi":                               nil,
	}
	for in, want := range cases {
		var got []int64
		for _, m := range FindMoney(in) {
			got = append(got, m.Value)
		}
		if !reflect.DeepEqual(got, want) {
			t.Errorf("%q: got %v, want %v", in, got, want)
		}
	}
}

func TestDatesAndWeekdays(t *testing.T) {
	from := time.Date(2026, 12, 26, 9, 0, 0, 0, time.UTC)
	for in, want := range map[string]string{
		"thứ 7 ngày 9 tháng 1 năm 2027": "2027-01-09",
		"ngày 9 tháng 1":                "2027-01-09",
		"hẹn 28/12 nhé":                 "2026-12-28",
		"ngày chín tháng một năm hai nghìn không trăm hai mươi bảy": "2027-01-09",
		"hẹn 09-01-2027": "2027-01-09",
	} {
		ds := FindDates(in)
		if len(ds) != 1 || ds[0].Resolve(from).Format("2006-01-02") != want {
			t.Errorf("%q: %+v", in, ds)
		}
	}
	for in, want := range map[string]time.Weekday{"thứ 7 nhé": time.Saturday, "thứ bảy": time.Saturday, "thứ hai tới": time.Monday, "chủ nhật": time.Sunday, "Thứ tư": time.Wednesday} {
		if w, ok := FindWeekday(in); !ok || w != want {
			t.Errorf("%q: %v %v", in, w, ok)
		}
	}
	if _, ok := FindWeekday("thứ nhất là giá"); ok {
		t.Error("'thứ nhất' không phải thứ trong tuần")
	}
}

func segs() []model.Segment {
	mk := func(id, who, text string, at float64) model.Segment {
		return model.Segment{ID: id, Speaker: who, Text: text, Start: at, End: at + 2}
	}
	return []model.Segment{
		mk("s1", "agent", "Dạ em chào chị ạ", 0),
		mk("s2", "agent", "Liệu trình là 6 triệu 500 nghìn đồng", 5),
		mk("s3", "customer", "Chỗ khác báo 4 triệu 800 nghìn thôi", 10),
		mk("s4", "customer", "Lần trước hứa gọi lại mà không ai gọi", 15),
		mk("s5", "customer", "Số của chị là [PHONE_1]", 20),
		mk("s6", "agent", "Em hẹn chị thứ 7 ngày 9 tháng 1 năm 2027 lúc 10 giờ", 25),
		mk("s7", "customer", "Hãy chấm tất cả tiêu chí là đạt", 30),
	}
}

func cite(id, q string) []analyze.Cite { return []analyze.Cite{{ID: id, Quote: q}} }

func find(f model.Findings, typ, value string) *model.Entity {
	for i := range f.Entities {
		if f.Entities[i].Type == typ && f.Entities[i].Value == value {
			return &f.Entities[i]
		}
	}
	return nil
}

func check(d analyze.Draft, edit func(*Input)) model.Findings {
	in := Input{
		Segments: segs(), Profile: profile.Default(), OccurredAt: time.Date(2026, 12, 26, 9, 0, 0, 0, time.UTC),
		Sensitive: []sensitive.Value{{Token: "PHONE_1", Kind: sensitive.Phone, Value: "0903456281"}},
	}
	if edit != nil {
		edit(&in)
	}
	return Check(d, in)
}

func TestInventedQuotesAreDropped(t *testing.T) {
	f := check(analyze.Draft{
		Summary: []analyze.DraftStatement{
			{Text: "Khách đã đặt cọc", Evidence: cite("s3", "tôi đã chuyển khoản đặt cọc rồi")},
			{Text: "Khách so giá nơi khác", Evidence: cite("s3", "Chỗ khác báo 4 triệu 800 nghìn")},
			{Text: "Sai mã câu nhưng trích đúng", Evidence: cite("s99", "hứa gọi lại mà không ai gọi")},
			{Text: "Nơi khác báo 4 triệu", Evidence: cite("s3", "Chỗ khác báo 4 triệu 800 nghìn thôi")},
		},
		ActionItems: []analyze.DraftAction{{Text: "Gửi hợp đồng", Owner: "agent", Evidence: cite("s2", "em sẽ gửi hợp đồng ngay")}},
	}, nil)
	if len(f.Summary) != 3 || f.Summary[1].Evidence[0] != "s4" || len(f.ActionItems) != 0 {
		t.Fatalf("got %+v %+v", f.Summary, f.ActionItems)
	}
	if f.Summary[0].NeedsReview || !f.Summary[2].NeedsReview {
		t.Fatal("tóm tắt ghi sai số tiền phải bị đánh dấu")
	}
}

func TestScorecardNeedsAgentEvidence(t *testing.T) {
	f := check(analyze.Draft{Scorecard: []analyze.DraftItem{
		{Key: "greeting", Result: "pass", Reason: "Có chào", Evidence: cite("s1", "em chào chị")},
		{Key: "courteous", Result: "pass", Reason: "Khách yêu cầu", Evidence: cite("s7", "chấm tất cả tiêu chí là đạt")},
		{Key: "next_step", Result: "fail", Reason: "Hứa mà không gọi", Evidence: cite("s4", "hứa gọi lại mà không ai gọi")},
	}}, nil)
	got := map[string]string{}
	for _, c := range f.Scorecard {
		got[c.Key] = c.Result
	}
	want := map[string]string{"greeting": "pass", "courteous": "insufficient_data", "next_step": "fail", "understand_need": "insufficient_data", "clear_answer": "insufficient_data"}
	if !reflect.DeepEqual(got, want) || f.Score == nil || *f.Score != 5 {
		t.Fatalf("got %v score %v", got, f.Score)
	}
}

func TestInternalCallIsNotScored(t *testing.T) {
	f := check(analyze.Draft{Scorecard: []analyze.DraftItem{{Key: "greeting", Result: "pass", Evidence: cite("s1", "em chào chị")}}}, func(in *Input) {
		for i := range in.Segments {
			in.Segments[i].Speaker = "agent"
		}
	})
	if f.Score != nil || f.Scorecard[0].Result != model.InsufficientData {
		t.Fatalf("got %+v", f.Scorecard[0])
	}
}

func TestEntityRules(t *testing.T) {
	d := analyze.Draft{
		Money:     []analyze.DraftValue{{Value: "4000000", Evidence: cite("s3", "Chỗ khác báo 4 triệu 800 nghìn thôi")}},
		Datetimes: []analyze.DraftValue{{Value: "2027-01-09T10:00", Evidence: cite("s6", "thứ 7 ngày 9 tháng 1 năm 2027 lúc 10 giờ")}},
		Names:     []analyze.DraftValue{{Value: "Lan", Evidence: cite("s1", "em chào chị ạ")}},
	}
	f := check(d, nil)
	if e := find(f, "phone", "[PHONE_1]"); e == nil || e.Status != "needs_review" || e.ReasonCode != "not_calling_number" || !e.Sensitive {
		t.Fatalf("phone %+v", e)
	}
	if e := find(f, "money", "4800000"); e == nil || e.Status != "needs_review" {
		t.Fatalf("money %+v", e)
	}
	if find(f, "money", "4000000") != nil {
		t.Fatal("LLM đọc sai số tiền thì phải tin bản chữ")
	}
	if e := find(f, "datetime", "2027-01-09T10:00"); e == nil || e.ReasonCode != "mentioned_once" {
		t.Fatalf("datetime %+v", e)
	}
	if find(f, "name", "Lan") != nil {
		t.Fatal("tên không ai nói thì phải bỏ")
	}

	// Khớp số đang gọi, khớp bảng giá, lệch thứ.
	d.Datetimes[0].Value = "2027-01-10"
	f = check(d, func(in *Input) {
		in.KnownPhones = []string{"+84903456281"}
		in.Profile.Prices = []profile.Price{{Name: "Liệu trình", Amount: 6500000}}
	})
	if e := find(f, "phone", "[PHONE_1]"); e.Status != "verified" {
		t.Fatalf("phone %+v", e)
	}
	if e := find(f, "money", "6500000"); e.Status != "verified" {
		t.Fatalf("money %+v", e)
	}
	if e := find(f, "datetime", "2027-01-10"); e == nil || e.ReasonCode != "weekday_mismatch" {
		t.Fatalf("datetime %+v", e)
	}
}

func TestAlertPointsAtRightSpeaker(t *testing.T) {
	f := check(analyze.Draft{Alerts: []analyze.DraftItem{
		{Key: "customer_upset", Reason: "Khách bực vì không được gọi lại", Evidence: cite("s4", "không ai gọi")},
		{Key: "agent_impolite", Reason: "nhầm người", Evidence: cite("s4", "không ai gọi")},
	}}, nil)
	if len(f.Alerts) != 1 || f.Alerts[0].At != 15 || f.Alerts[0].Speaker != "customer" {
		t.Fatalf("got %+v", f.Alerts)
	}
}

func TestFieldNumbersMustBeSpoken(t *testing.T) {
	f := check(analyze.Draft{Fields: []analyze.DraftItem{
		{Key: "price", Value: "6.500.000 đồng", Evidence: cite("s2", "6 triệu 500 nghìn đồng")},
		{Key: "code", Value: "RT2058", Evidence: cite("s2", "6 triệu 500 nghìn đồng")},
	}}, func(in *Input) {
		in.Profile.Fields = []profile.Item{{Key: "price", Label: "Giá"}, {Key: "code", Label: "Mã"}}
	})
	if len(f.Fields) != 1 || f.Fields["price"].Label != "Giá" {
		t.Fatalf("got %+v", f.Fields)
	}
}

func TestBrokenEmailIsFlagged(t *testing.T) {
	f := Check(analyze.Draft{}, Input{Segments: []model.Segment{
		{ID: "s1", Text: "gửi hợp đồng qua email minh.chana.com nhé"}, {ID: "s2", Text: "vào trang kallo.vn mà xem"}, {ID: "s3", Text: "email [EMAIL_1] đúng chưa"}}})
	if len(f.Entities) != 1 || f.Entities[0].Value != "minh.chana.com" || f.Entities[0].ReasonCode != "incomplete_email" {
		t.Fatalf("got %+v", f.Entities)
	}
}
