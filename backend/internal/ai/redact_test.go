package ai

import "testing"

func TestRedactPII(t *testing.T) {
	cases := []struct{ in, want string }{
		{"Số em là 0912 345 678 nhé", "Số em là [SĐT] nhé"},
		{"gọi +84912345678", "gọi [SĐT]"},
		{"CCCD 001203004567", "CCCD [CCCD]"},
		{"thẻ 4111-1111-1111-1111", "thẻ [SỐ THẺ]"},
		{"mail a.b@kallo.vn ạ", "mail [EMAIL] ạ"},
		{"không chín một hai ba bốn năm sáu bảy tám", "[SỐ]"},
		{"hẹn 10:30, máy nhánh 101, giá 500000", "hẹn 10:30, máy nhánh 101, giá 500000"},
		{"một hai ba", "một hai ba"},
	}
	for _, c := range cases {
		if got := RedactPII(c.in); got != c.want {
			t.Errorf("RedactPII(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}
