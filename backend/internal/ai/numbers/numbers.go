// Package numbers đổi số tiền và ngày tháng đọc bằng chữ sang chữ số. Có model chép lời viết "6 triệu 500 nghìn",
// có model viết "sáu triệu năm trăm nghìn"; phần kiểm giá trị phải hiểu cả hai.
package numbers

import (
	"regexp"
	"strconv"
	"strings"
)

var digitOf = map[string]int{
	"không": 0, "một": 1, "mốt": 1, "hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "lăm": 5, "nhăm": 5,
	"sáu": 6, "bảy": 7, "bẩy": 7, "tám": 8, "chín": 9,
}

const (
	word   = `(?:không|một|mốt|hai|ba|bốn|tư|năm|lăm|nhăm|sáu|bảy|bẩy|tám|chín|mười|mươi|trăm|linh|lẻ)`
	run    = word + `(?:\s+` + word + `)*`
	month  = `(?:mười\s+một|mười\s+hai|mười|một|hai|ba|tư|bốn|năm|sáu|bảy|bẩy|tám|chín|\d{1,2})`
	before = `(^|[^\p{L}\d])`
	after  = `([^\p{L}\d]|$)`
)

var (
	reDate = regexp.MustCompile(`(?i)` + before + `((?:ngày|mùng|mồng)\s+)(` + run + `|\d{1,2})(\s+tháng\s+)(` + month + `)` +
		`(?:(\s+năm\s+)((?:hai|một)\s+(?:nghìn|ngàn)(?:\s+` + word + `)*|hai\s+không\s+` + word + `\s+` + word + `))?` + after)
	reScaled   = regexp.MustCompile(`(?i)` + before + `(` + run + `)(\s+(?:nghìn|ngàn|triệu|tỷ|tỉ|đồng))` + after)
	reTail     = regexp.MustCompile(`(?i)((?:triệu|tỷ|tỉ)\s+)(` + run + `)` + after)
	reThousand = regexp.MustCompile(`(?i)\s+(?:nghìn|ngàn)(?:\s+|$)`)
)

// under1000 đọc một cụm dưới một nghìn. Cụm mơ hồ ("hai ba" có thể là "hai hoặc ba") trả false.
func under1000(s string) (int, bool) {
	w := strings.Fields(strings.ToLower(s))
	hundreds, hasHundreds := 0, false
	if len(w) >= 2 && w[1] == "trăm" {
		d, ok := digitOf[w[0]]
		if !ok {
			return 0, false
		}
		hundreds, hasHundreds, w = d*100, true, w[2:]
	}
	if len(w) == 0 {
		return hundreds, hasHundreds
	}
	if hasHundreds && len(w) == 2 && (w[0] == "linh" || w[0] == "lẻ") {
		d, ok := digitOf[w[1]]
		return hundreds + d, ok
	}
	if w[0] == "mười" {
		if len(w) == 1 {
			return hundreds + 10, true
		}
		d, ok := digitOf[w[1]]
		return hundreds + 10 + d, ok && d > 0 && len(w) == 2
	}
	first, ok := digitOf[w[0]]
	if !ok {
		return 0, false
	}
	switch {
	case len(w) == 1 && hasHundreds: // "năm trăm hai" là 520 hay 502: để người xác nhận
		return 0, false
	case len(w) == 1:
		return first, true
	case w[1] == "mươi" && first > 1:
		if len(w) == 2 {
			return hundreds + first*10, true
		}
		d, ok := digitOf[w[2]]
		return hundreds + first*10 + d, ok && d > 0 && len(w) == 3
	case len(w) == 2 && first > 1: // nói tắt "hai lăm", "một trăm hai ba"
		d, ok := digitOf[w[1]]
		short := w[1] == "mốt" || w[1] == "tư" || w[1] == "lăm" || w[1] == "nhăm"
		return hundreds + first*10 + d, ok && d > 0 && (short || hasHundreds)
	}
	return 0, false
}

// year đọc năm: "hai nghìn không trăm hai mươi bảy", "hai nghìn hai bảy", "hai không hai bảy".
func year(s string) (int, bool) {
	if m := reThousand.FindStringIndex(s); m != nil {
		head, ok := under1000(s[:m[0]])
		rest := strings.TrimSpace(s[m[1]:])
		if !ok || rest == "" {
			return head * 1000, ok
		}
		n, ok := under1000(rest)
		if !ok { // sau "nghìn" thì "hai bảy" chỉ có thể là 27
			n, ok = under1000("không trăm " + rest)
		}
		y := head*1000 + n
		return y, ok && y >= 1900 && y < 2100
	}
	y := 0
	for _, w := range strings.Fields(strings.ToLower(s)) {
		d, ok := digitOf[w]
		if !ok {
			return 0, false
		}
		y = y*10 + d
	}
	return y, y >= 2000 && y < 2100
}

// replace đổi nhóm con của mọi chỗ khớp; dò lại từ sau phần vừa đổi vì hai chỗ khớp có thể dùng chung dấu cách.
func replace(re *regexp.Regexp, text string, f func(groups []string) (string, bool)) string {
	var b strings.Builder
	for {
		m := re.FindStringSubmatchIndex(text)
		if m == nil {
			return b.String() + text
		}
		groups := make([]string, len(m)/2)
		for i := range groups {
			if m[2*i] >= 0 {
				groups[i] = text[m[2*i]:m[2*i+1]]
			}
		}
		end := m[len(m)-2] // giữ lại ký tự đứng sau cho lần dò tiếp
		out, ok := f(groups)
		if !ok {
			out = text[m[0]:end]
		}
		b.WriteString(text[:m[0]])
		b.WriteString(out)
		text = text[end:]
	}
}

// ToDigits đổi số tiền và ngày tháng đọc bằng chữ sang chữ số: "sáu triệu năm trăm nghìn" thành "6 triệu 500 nghìn".
// Số ở ngữ cảnh khác được giữ nguyên vì "năm", "ba", "không" còn có nghĩa khác.
func ToDigits(text string) string {
	text = replace(reDate, text, func(g []string) (string, bool) {
		day, ok1 := number(g[3])
		mon, ok2 := number(g[5])
		if !ok1 || !ok2 {
			return "", false
		}
		out := g[1] + g[2] + strconv.Itoa(day) + g[4] + strconv.Itoa(mon)
		if g[7] != "" {
			if y, ok := year(g[7]); ok {
				return out + g[6] + strconv.Itoa(y), true
			}
			return out + g[6] + g[7], true
		}
		return out, true
	})
	text = replace(reScaled, text, func(g []string) (string, bool) {
		n, ok := under1000(g[2])
		return g[1] + strconv.Itoa(n) + g[3], ok && n > 0
	})
	return replace(reTail, text, func(g []string) (string, bool) { // "bốn triệu tám"
		n, ok := under1000(g[2])
		return g[1] + strconv.Itoa(n), ok && n > 0
	})
}

func number(s string) (int, bool) {
	if n, err := strconv.Atoi(s); err == nil {
		return n, true
	}
	return under1000(s)
}
