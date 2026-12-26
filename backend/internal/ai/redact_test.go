package ai

import "testing"

func TestRedactPII(t *testing.T) {
	cases := []struct{ in, want string }{
		{"Số em là 0912 345 678 nhé", "Số em là [PHONE_1] nhé"},
		{"gọi +84912345678", "gọi [PHONE_1]"},
		{"CCCD 001203004567", "CCCD [ID_1]"},
		{"thẻ 4111-1111-1111-1111", "thẻ [CARD_1]"},
		{"mail a.b@kallo.vn ạ", "mail [EMAIL_1] ạ"},
		{"không chín một hai ba bốn năm sáu bảy tám", "[PHONE_1]"},
		{"hẹn 10:30, máy nhánh 101, giá 500000", "hẹn 10:30, máy nhánh 101, giá 500000"},
		{"một hai ba", "một hai ba"},
	}
	for _, c := range cases {
		if got := RedactPII(c.in); got != c.want {
			t.Errorf("RedactPII(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}
