// Package sensitive tìm và che dữ liệu cá nhân trong bản chữ trước khi gửi LLM: số điện thoại, giấy tờ,
// số thẻ, email. Giá tiền và ngày tháng được giữ nguyên vì là nội dung chính của cuộc gọi.
package sensitive

import (
	"fmt"
	"regexp"
	"sort"
	"strings"
)

// Kind là loại dữ liệu cá nhân, đồng thời là tiền tố của nhãn thay thế ([PHONE_1]).
type Kind string

const (
	Phone    Kind = "PHONE"
	IDNumber Kind = "ID"
	Card     Kind = "CARD"
	Email    Kind = "EMAIL"
	Number   Kind = "NUMBER" // dãy số dài chưa rõ loại: số tài khoản, mã khách hàng
)

// Match là một giá trị nhạy cảm tìm thấy; Start, End là vị trí byte trong văn bản gốc.
type Match struct {
	Kind       Kind
	Value      string // đã chuẩn hóa: chỉ còn chữ số (có thể kèm dấu +), hoặc email viết thường
	Start, End int
}

var (
	reEmail = regexp.MustCompile(`(?i)[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}`)
	reDigit = regexp.MustCompile(`\+?\d(?:[\s.\-,]{0,2}\d){6,}`)
	// Dãy đọc từng chữ số, có thể xen chữ số viết liền ("09 không ba bốn...").
	reSpoken = regexp.MustCompile(`(?i)(?:` + spokenWord + `|\d+)(?:[\s,.\-]+(?:` + spokenWord + `|\d+)){5,}`)

	reDate = regexp.MustCompile(`(?:0?[1-9]|[12]\d|3[01])([-/.])(?:0?[1-9]|1[0-2])([-/.])(?:19|20)\d{2}|(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])`)
	// Số có phân cách hàng nghìn, nhóm đầu không bắt đầu bằng 0.
	reGrouped  = regexp.MustCompile(`^[1-9]\d{0,2}(?:[.,\s]\d{3})+$`)
	reCurrency = regexp.MustCompile(`(?i)^\s*(?:đồng|đ|vnd|vnđ|nghìn|ngàn|triệu|tr|tỷ|tỉ|k|usd|đô|dollars?|eur)(?:[^\p{L}]|$)`)
	rePriceCue = regexp.MustCompile(`(?i)(?:giá|phí|tiền|tổng|cọc|thanh toán|chuyển khoản)[^\d.!?]{0,20}$`)
	reTimeCue  = regexp.MustCompile(`(?i)^\s+\d{1,2}(?:\s*(?:giờ|h|:)|:\d{2})`)
)

const spokenWord = `(?:không|một|mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín)`

var spokenDigits = map[string]string{
	"không": "0", "một": "1", "mốt": "1", "hai": "2", "ba": "3", "bốn": "4", "tư": "4", "năm": "5",
	"lăm": "5", "sáu": "6", "bảy": "7", "bẩy": "7", "tám": "8", "chín": "9",
}

// Find trả các giá trị nhạy cảm theo thứ tự xuất hiện, không chồng nhau.
func Find(text string) []Match {
	var out []Match
	taken := func(a, b int) bool {
		for _, m := range out {
			if a < m.End && b > m.Start {
				return true
			}
		}
		return false
	}
	for _, r := range reEmail.FindAllStringIndex(text, -1) {
		out = append(out, Match{Email, strings.ToLower(text[r[0]:r[1]]), r[0], r[1]})
	}
	for _, r := range reDigit.FindAllStringIndex(text, -1) {
		if taken(r[0], r[1]) {
			continue
		}
		for _, part := range splitLists(text, r[0], r[1]) {
			raw := text[part[0]:part[1]]
			d := digits(raw)
			if len(d) < 7 || isMoney(text, part[0], part[1], d) {
				continue
			}
			out = append(out, Match{classify(d, strings.HasPrefix(raw, "+")), d, part[0], part[1]})
		}
	}
	for _, r := range reSpoken.FindAllStringIndex(text, -1) {
		start, end, ok := wordBounds(text, r[0], r[1])
		if !ok || taken(start, end) {
			continue
		}
		var b strings.Builder
		words := 0
		for _, w := range strings.FieldsFunc(strings.ToLower(text[start:end]), func(c rune) bool { return strings.ContainsRune(" \t\n,.-", c) }) {
			if d, ok := spokenDigits[w]; ok {
				b.WriteString(d)
				words++
			} else {
				b.WriteString(w)
			}
		}
		if d := b.String(); words > 0 && len(d) >= 7 {
			out = append(out, Match{classify(d, false), d, start, end})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Start < out[j].Start })
	return out
}

// wordBounds loại cụm khớp nằm giữa một từ khác (Go RE2 không có \b cho chữ có dấu).
func wordBounds(text string, a, b int) (int, int, bool) {
	isLetter := func(r rune) bool { return regexpLetter.MatchString(string(r)) }
	for _, r := range lastRune(text[:a]) {
		if isLetter(r) { // bỏ từ đầu bị cắt giữa chừng
			i := strings.IndexAny(text[a:b], " \t\n,.-")
			if i < 0 {
				return 0, 0, false
			}
			a += i + 1
		}
	}
	for _, r := range text[b:] {
		if isLetter(r) {
			i := strings.LastIndexAny(text[a:b], " \t\n,.-")
			if i < 0 {
				return 0, 0, false
			}
			b = a + i
		}
		break
	}
	return a, b, true
}

var regexpLetter = regexp.MustCompile(`\p{L}`)

func lastRune(s string) string {
	r := []rune(s)
	if len(r) == 0 {
		return ""
	}
	return string(r[len(r)-1])
}

// splitLists tách dãy liệt kê ("phòng 101, 102, 103") thành từng số; chỉ dãy bắt đầu bằng 0 hoặc + mới
// được coi là một số điện thoại đọc ngắt quãng bằng dấu phẩy.
func splitLists(text string, a, b int) [][2]int {
	if text[a] == '0' || text[a] == '+' || !strings.Contains(text[a:b], ",") {
		return withoutDates(text, a, b)
	}
	var out [][2]int
	for a < b {
		end := b
		if i := strings.IndexByte(text[a:b], ','); i >= 0 {
			end = a + i
		}
		for a < end && text[a] == ' ' {
			a++
		}
		if a < end {
			out = append(out, withoutDates(text, a, end)...)
		}
		a = end + 1
	}
	return out
}

// withoutDates cắt ngày tháng ra khỏi dãy số. Dãy dính liền ngày với chữ số khác (090.12.12.2027) được
// coi là số điện thoại, trừ khi phần sau là giờ ("09-01-2027 10 giờ").
func withoutDates(text string, a, b int) [][2]int {
	for _, r := range reDate.FindAllStringSubmatchIndex(text[a:b], -1) {
		s, e := a+r[0], a+r[1]
		if r[2] >= 0 && text[a+r[2]:a+r[3]] != text[a+r[4]:a+r[5]] {
			continue
		}
		if s > a && text[s-1] != ' ' && text[s-1] != ',' || s > a && len(digits(text[a:s])) >= 3 {
			continue
		}
		rest := text[e:]
		if e < b && !reTimeCue.MatchString(rest) && !strings.HasPrefix(rest, ",") {
			continue
		}
		var out [][2]int
		if e < b {
			out = append(out, withoutDates(text, e+1, b)...)
		}
		return out
	}
	return [][2]int{{a, b}}
}

func isMoney(text string, a, b int, d string) bool {
	if d[0] == '0' || text[a] == '+' {
		return false
	}
	if reCurrency.MatchString(text[b:]) {
		return true
	}
	if reGrouped.MatchString(text[a:b]) && !strings.Contains(text[a:b], " ") {
		return len(d) <= 10 // "84.903.456.281" là số điện thoại
	}
	return len(d) <= 9 && rePriceCue.MatchString(text[:a])
}

func classify(d string, plus bool) Kind {
	switch n := len(d); {
	case n >= 13:
		return Card
	case plus, strings.HasPrefix(d, "84") && n == 11, d[0] == '0' && (n == 10 || n == 11):
		return Phone
	case n == 12, n == 9 && d[0] != '0':
		return IDNumber
	case d[0] == '0' && n < 12:
		return Phone // chép thiếu chữ số vẫn phải che
	default:
		return Number
	}
}

func digits(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, s)
}

// NormalizePhone đưa số Việt Nam dạng +84/84 về dạng bắt đầu bằng 0 để so sánh.
func NormalizePhone(s string) string {
	d := digits(s)
	if strings.HasPrefix(d, "84") && len(d) >= 11 {
		return "0" + d[2:]
	}
	return d
}

// Value là một giá trị đã thay bằng nhãn.
type Value struct {
	Token string // PHONE_1, không kèm ngoặc
	Kind  Kind
	Value string
}

// Vault cấp nhãn ổn định trong một cuộc gọi: cùng một giá trị luôn nhận cùng một nhãn.
type Vault struct {
	values []Value
	count  map[Kind]int
}

func NewVault() *Vault { return &Vault{count: map[Kind]int{}} }

// Values trả các giá trị gốc đã thay, theo thứ tự gặp.
func (v *Vault) Values() []Value { return v.values }

func (v *Vault) token(k Kind, value string) string {
	if k == Phone {
		value = NormalizePhone(value)
	}
	for _, x := range v.values {
		if x.Kind == k && x.Value == value {
			return x.Token
		}
	}
	v.count[k]++
	x := Value{Token: fmt.Sprintf("%s_%d", k, v.count[k]), Kind: k, Value: value}
	v.values = append(v.values, x)
	return x.Token
}

// Mask thay mọi giá trị nhạy cảm bằng nhãn dạng [PHONE_1].
func (v *Vault) Mask(text string) string {
	var b strings.Builder
	last := 0
	for _, m := range Find(text) {
		b.WriteString(text[last:m.Start])
		b.WriteString("[" + v.token(m.Kind, m.Value) + "]")
		last = m.End
	}
	b.WriteString(text[last:])
	return b.String()
}

// MaskAll che các câu liên tiếp của một người. Số đọc ngắt quãng nằm ở nhiều câu ("0903", "456 281") vẫn
// được nhận ra: nhãn đặt ở câu đầu, phần còn lại ở câu sau bị xóa.
func (v *Vault) MaskAll(texts []string) []string {
	starts := make([]int, len(texts))
	var all strings.Builder
	for i, t := range texts {
		if i > 0 {
			all.WriteByte('\n')
		}
		starts[i] = all.Len()
		all.WriteString(t)
	}
	joined := all.String()
	out := make([]string, len(texts))
	matches := Find(joined)
	for i, t := range texts {
		from, to := starts[i], starts[i]+len(t)
		var b strings.Builder
		pos := from
		for _, m := range matches {
			if m.End <= from || m.Start >= to {
				continue
			}
			if m.Start >= from {
				b.WriteString(joined[pos:m.Start])
				b.WriteString("[" + v.token(m.Kind, m.Value) + "]")
			}
			pos = min(m.End, to)
		}
		b.WriteString(joined[pos:to])
		out[i] = strings.TrimSpace(b.String())
	}
	return out
}

// Reveal thay nhãn trở lại giá trị gốc, chỉ dùng cho người có quyền xem.
func Reveal(text string, values []Value) string {
	for _, v := range values {
		text = strings.ReplaceAll(text, "["+v.Token+"]", v.Value)
	}
	return text
}

// Obscure trả bản rút gọn để nhận ra mà không lộ giá trị: 3 ký tự cuối.
func Obscure(s string) string {
	r := []rune(s)
	if len(r) <= 3 {
		return "***"
	}
	return strings.Repeat("*", len(r)-3) + string(r[len(r)-3:])
}
