package verify

import (
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
)

// reasons giải thích vì sao một giá trị cần xác nhận; mã dùng cho máy, câu chữ hiện cho người dùng.
var reasons = map[string]string{
	"not_calling_number":  "Không khớp số đang gọi",
	"invalid_length":      "Không đủ hoặc thừa chữ số",
	"mentioned_once":      "Chỉ một bên nhắc tới",
	"low_confidence":      "Đoạn này nghe không rõ",
	"incomplete_email":    "Không nghe đủ địa chỉ email",
	"unparsed":            "Không đối chiếu được với bản chữ",
	"weekday_mismatch":    "Thứ và ngày không khớp nhau",
	"date_incomplete":     "Không nói đủ ngày tháng",
	"unknown_name":        "Chưa khớp tên nào đã biết",
	"personal_identifier": "Số cá nhân nghe từ cuộc gọi, cần xác nhận",
}

func review(e *model.Entity, code string) {
	e.Status, e.ReasonCode, e.Reason = model.NeedsReview, code, reasons[code]
}

var entityOf = map[sensitive.Kind]string{
	sensitive.Phone: model.EntityPhone, sensitive.Email: model.EntityEmail, sensitive.IDNumber: model.EntityIDNumber,
	sensitive.Card: model.EntityCard, sensitive.Number: model.EntityNumber,
}

func (c *checker) entities(d analyze.Draft, f *model.Findings) {
	add := func(e model.Entity) {
		e.ID = entityID(len(f.Entities) + 1)
		f.Entities = append(f.Entities, e)
	}
	c.personal(add)
	c.brokenEmails(add)
	c.money(d, add)
	c.datetimes(d, add)
	c.names(d, add)
}

// personal: dữ liệu cá nhân do code tìm ở máy chủ, LLM chỉ thấy nhãn. Value giữ nhãn, giá trị thật lưu riêng.
func (c *checker) personal(add func(model.Entity)) {
	known := map[string]bool{}
	for _, p := range c.KnownPhones {
		known[sensitive.NormalizePhone(p)] = true
	}
	for _, v := range c.Sensitive {
		e := model.Entity{Type: entityOf[v.Kind], Value: "[" + v.Token + "]", Sensitive: true, Evidence: []string{}}
		for _, s := range c.Segments {
			if strings.Contains(s.Text, e.Value) {
				e.Evidence = append(e.Evidence, s.ID)
			}
		}
		if len(e.Evidence) == 0 {
			continue
		}
		switch n := len(v.Value); {
		case v.Kind != sensitive.Phone:
			review(&e, "personal_identifier")
		case known[v.Value]:
			e.Status = model.Verified
		case n < 10 || n > 11:
			review(&e, "invalid_length")
		default:
			review(&e, "not_calling_number")
		}
		add(e)
	}
}

var (
	reEmailCue = regexp.MustCompile(`(?i)\be-?mail\b|\bgmail\b`)
	reDomain   = regexp.MustCompile(`(?i)[a-z0-9][a-z0-9._-]*\.(?:com|vn|net|org|edu|io)\b`)
)

// brokenEmails: chép lời hay làm mất phần "a còng", để lại "ten.congty.com". Báo để người nghe lại thay vì im lặng.
func (c *checker) brokenEmails(add func(model.Entity)) {
	for _, s := range c.Segments {
		if !reEmailCue.MatchString(s.Text) || strings.Contains(s.Text, "@") || strings.Contains(s.Text, "[EMAIL_") {
			continue
		}
		if v := reDomain.FindString(s.Text); v != "" {
			e := model.Entity{Type: model.EntityEmail, Value: strings.ToLower(v), Evidence: []string{s.ID}}
			review(&e, "incomplete_email")
			add(e)
		}
	}
}

// bothSides: cả khách và nhân viên cùng nói.
func (c *checker) bothSides(ids []string) bool {
	return c.saidBy(ids, model.SpeakerAgent) && c.saidBy(ids, model.SpeakerCustomer)
}

// money: code tự đọc số tiền trong bản chữ; LLM chỉ bổ sung cách nói mà code không đọc được.
func (c *checker) money(d analyze.Draft, add func(model.Entity)) {
	found := map[int64][]string{}
	var order []int64
	note := func(v int64, id string) {
		if _, ok := found[v]; !ok {
			order = append(order, v)
		}
		found[v] = appendUnique(found[v], id)
	}
	for _, s := range c.Segments {
		for _, m := range FindMoney(s.Text) {
			note(m.Value, s.ID)
		}
	}
	priced := map[int64]bool{}
	for _, p := range c.Profile.Prices {
		priced[p.Amount] = true
	}
	for _, v := range order {
		e := model.Entity{Type: model.EntityMoney, Value: strconv.FormatInt(v, 10), Unit: "VND", Evidence: found[v], Status: model.Verified}
		switch {
		case c.lowConfidence(e.Evidence):
			review(&e, "low_confidence")
		case !priced[v] && !c.bothSides(e.Evidence):
			review(&e, "mentioned_once")
		}
		add(e)
	}
	for _, x := range d.Money {
		v, err := strconv.ParseInt(strings.NewReplacer(".", "", ",", "", " ", "").Replace(x.Value), 10, 64)
		ev := c.cite(x.Evidence)
		if err != nil || v < 1000 || len(ev) == 0 || found[v] != nil {
			continue
		}
		covered := false // câu này code đã đọc ra số khác: tin code, không tin LLM
		for _, s := range c.segs(ev) {
			covered = covered || len(FindMoney(s.Text)) > 0
		}
		if covered {
			continue
		}
		found[v] = ev
		e := model.Entity{Type: model.EntityMoney, Value: strconv.FormatInt(v, 10), Unit: "VND", Evidence: ev}
		review(&e, "unparsed")
		add(e)
	}
}

func (c *checker) datetimes(d analyze.Draft, add func(model.Entity)) {
	type item struct {
		value string
		ev    []string
	}
	var items []item
	put := func(value string, ev []string) {
		for i := range items {
			a, b := items[i].value, value
			if a[:10] != b[:10] || len(a) > 10 && len(b) > 10 && a != b {
				continue
			}
			if len(b) > len(a) {
				items[i].value = b
			}
			for _, id := range ev {
				items[i].ev = appendUnique(items[i].ev, id)
			}
			return
		}
		items = append(items, item{value, ev})
	}
	for _, x := range d.Datetimes {
		v := strings.TrimSpace(x.Value)
		if len(v) > 16 {
			v = v[:16]
		}
		_, errDate := time.Parse("2006-01-02", v)
		_, errTime := time.Parse("2006-01-02T15:04", v)
		if ev := c.cite(x.Evidence); (errDate == nil || errTime == nil) && len(ev) > 0 {
			put(strings.TrimSuffix(v, "T00:00"), ev)
		}
	}
	for _, s := range c.Segments { // ngày nói rõ mà LLM bỏ sót
		for _, dt := range FindDates(s.Text) {
			put(dt.Resolve(c.OccurredAt).Format("2006-01-02"), []string{s.ID})
		}
	}
	for _, it := range items {
		e := model.Entity{Type: model.EntityDatetime, Value: it.value, Evidence: it.ev, Status: model.Verified}
		day, _ := time.Parse("2006-01-02", it.value[:10])
		explicit, weekday, mismatch := false, false, false
		for _, s := range c.segs(it.ev) {
			for _, dt := range FindDates(s.Text) {
				explicit = explicit || dt.Resolve(c.OccurredAt).Equal(day)
			}
			if w, ok := FindWeekday(s.Text); ok {
				weekday = true
				mismatch = mismatch || w != day.Weekday()
			}
		}
		switch {
		case mismatch:
			review(&e, "weekday_mismatch")
		case !explicit:
			review(&e, "date_incomplete")
		case c.lowConfidence(it.ev):
			review(&e, "low_confidence")
		case !weekday || !c.bothSides(it.ev):
			review(&e, "mentioned_once")
		}
		add(e)
	}
}

func (c *checker) names(d analyze.Draft, add func(model.Entity)) {
	known := map[string]bool{}
	for _, n := range c.KnownNames {
		known[normalize(n)] = true
	}
	seen := map[string]bool{}
	for _, x := range d.Names {
		name, ev := strings.TrimSpace(x.Value), c.cite(x.Evidence)
		n := normalize(name)
		if n == "" || seen[n] || len(ev) == 0 || strings.Contains(name, "[") {
			continue
		}
		spoken := false
		for _, s := range c.segs(ev) {
			spoken = spoken || strings.Contains(" "+normalize(s.Text)+" ", " "+n+" ")
		}
		if !spoken {
			continue
		}
		seen[n] = true
		e := model.Entity{Type: model.EntityName, Value: name, Evidence: ev, Status: model.Verified}
		if !known[n] {
			review(&e, "unknown_name")
		}
		add(e)
	}
}

func appendUnique(list []string, s string) []string {
	for _, x := range list {
		if x == s {
			return list
		}
	}
	return append(list, s)
}
