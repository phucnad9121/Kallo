package verify

import (
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/numbers"
)

// Money là một số tiền tìm thấy trong văn bản.
type Money struct {
	Value int64
	Text  string
}

var (
	reMoneyUnit = regexp.MustCompile(`(?i)(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(tỷ|tỉ|triệu|nghìn|ngàn|trăm|k|tr|đồng|đ|vnđ|vnd)(?:[^\p{L}\d]|$|(\d))`)
	reTrailing  = regexp.MustCompile(`(?i)^\s*(rưỡi|\d{1,3})(?:\s*(?:đồng|đ|vnd|vnđ|thôi|nhé|ạ|em|anh|chị|nha|nữa|à|hả|ấy)(?:[^\p{L}]|$)|\s*[,.?!;]|\s*$)`)
	reGrouped   = regexp.MustCompile(`(?:^|[^\d.,/-])([1-9]\d{0,2}(?:[.,]\d{3})+)(?:[^\d/-]|$)`)

	unitValue = map[string]float64{
		"tỷ": 1e9, "tỉ": 1e9, "triệu": 1e6, "tr": 1e6, "nghìn": 1e3, "ngàn": 1e3, "k": 1e3, "trăm": 100,
		"đồng": 1, "đ": 1, "vnđ": 1, "vnd": 1,
	}
)

func parseNumber(s string) float64 {
	if regexp.MustCompile(`^\d{1,3}([.,]\d{3})+$`).MatchString(s) {
		s = strings.NewReplacer(".", "", ",", "").Replace(s)
	}
	f, _ := strconv.ParseFloat(strings.Replace(s, ",", ".", 1), 64)
	return f
}

// FindMoney đọc số tiền viết theo cách nói tiếng Việt: "6 triệu 500 nghìn đồng", "4 triệu 8", "4,8 triệu",
// "1 triệu rưỡi", "500k", "6.500.000", "sáu triệu năm trăm nghìn".
func FindMoney(text string) []Money {
	text = numbers.ToDigits(text)
	var out []Money
	for pos := 0; pos < len(text); {
		m := reMoneyUnit.FindStringSubmatchIndex(text[pos:])
		if m == nil {
			break
		}
		start := pos + m[0]
		total, end, last := 0.0, 0, 0.0
		for m != nil && (end == 0 || strings.TrimSpace(text[end:pos+m[0]]) == "") {
			unit := unitValue[strings.ToLower(text[pos+m[4]:pos+m[5]])]
			if last > 0 && unit >= last { // "6 triệu 5 triệu" là hai số tiền
				break
			}
			n := parseNumber(text[pos+m[2] : pos+m[3]])
			if unit == 1 && last > 1 { // "6 triệu 500 đồng" hiếm gặp: coi là lẻ đúng nghĩa
				total += n
			} else {
				total += n * unit
			}
			last, end = unit, pos+m[5]
			pos = end
			m = reMoneyUnit.FindStringSubmatchIndex(text[pos:])
		}
		if t := reTrailing.FindStringSubmatchIndex(text[end:]); t != nil && last >= 1e6 {
			tail := strings.ToLower(text[end+t[2] : end+t[3]])
			if tail == "rưỡi" {
				total += last / 2
			} else { // "4 triệu 8" = 4.800.000; "4 triệu 85" = 4.850.000
				n, _ := strconv.ParseFloat("0."+tail, 64)
				total += n * last
			}
			end += t[3]
			pos = end
		}
		if total >= 1000 {
			out = append(out, Money{int64(total + 0.5), strings.TrimSpace(text[start:end])})
		}
	}
	for _, m := range reGrouped.FindAllStringSubmatchIndex(text, -1) {
		raw := text[m[2]:m[3]]
		dup := false
		for _, o := range out {
			dup = dup || strings.Contains(o.Text, raw)
		}
		if v := int64(parseNumber(raw)); !dup && v >= 10000 {
			out = append(out, Money{v, raw})
		}
	}
	return out
}

// Date là một ngày nói rõ ngày và tháng.
type Date struct {
	Day, Month, Year int // Year = 0 khi không nói năm
	Text             string
}

var (
	reDateWords = regexp.MustCompile(`(?i)(?:ngày|mùng|mồng)?\s*(\d{1,2})\s*tháng\s*(\d{1,2})(?:\s*(?:năm|,)?\s*((?:19|20)\d{2}))?`)
	reDateSlash = regexp.MustCompile(`(?:^|[^\d.,/-])(\d{1,2})([/-])(\d{1,2})(?:[/-]((?:19|20)\d{2}))?(?:[^\d/-]|$)`)
	reWeekday   = regexp.MustCompile(`(?i)(?:^|[^\p{L}])(chủ nhật|(?:thứ|t)\s*(?:hai|ba|tư|năm|sáu|bảy|bẩy|[2-7]))(?:[^\p{L}\d]|$)`)
)

// FindDates trả các ngày nói rõ trong câu.
func FindDates(text string) []Date {
	text = numbers.ToDigits(text)
	var out []Date
	add := func(d, m, y, raw string) {
		day, _ := strconv.Atoi(d)
		month, _ := strconv.Atoi(m)
		year, _ := strconv.Atoi(y)
		if day >= 1 && day <= 31 && month >= 1 && month <= 12 {
			out = append(out, Date{day, month, year, strings.TrimSpace(raw)})
		}
	}
	for _, m := range reDateWords.FindAllStringSubmatch(text, -1) {
		add(m[1], m[2], m[3], m[0])
	}
	for _, m := range reDateSlash.FindAllStringSubmatch(text, -1) {
		add(m[1], m[3], m[4], m[0])
	}
	return out
}

// Resolve điền năm còn thiếu bằng lần gần nhất tính từ ngày gọi.
func (d Date) Resolve(from time.Time) time.Time {
	y := d.Year
	if y == 0 {
		y = from.Year()
		if t := time.Date(y, time.Month(d.Month), d.Day, 23, 59, 0, 0, from.Location()); t.Before(from.AddDate(0, 0, -1)) {
			y++
		}
	}
	return time.Date(y, time.Month(d.Month), d.Day, 0, 0, 0, 0, time.UTC)
}

// FindWeekday trả thứ được nhắc trong câu.
func FindWeekday(text string) (time.Weekday, bool) {
	m := reWeekday.FindStringSubmatch(text)
	if m == nil {
		return 0, false
	}
	s := strings.ToLower(m[1])
	if s == "chủ nhật" {
		return time.Sunday, true
	}
	for i, names := range [][]string{{"hai", "2"}, {"ba", "3"}, {"tư", "4"}, {"năm", "5"}, {"sáu", "6"}, {"bảy", "7"}, {"bẩy", "7"}} {
		for _, n := range names {
			if strings.HasSuffix(s, n) {
				return time.Weekday(min(i+1, 6)), true
			}
		}
	}
	return 0, false
}
