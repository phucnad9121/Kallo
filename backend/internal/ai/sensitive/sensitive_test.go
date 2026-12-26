package sensitive

import "testing"

func TestMask(t *testing.T) {
	cases := []struct{ name, in, want string }{
		{"giữ giá tiền", "Gói này 6.500.000 đồng một liệu trình", "Gói này 6.500.000 đồng một liệu trình"},
		{"giữ giá không phân cách", "tổng 6500000 đồng", "tổng 6500000 đồng"},
		{"giữ giá lớn không đơn vị", "giá là 12.500.000 nhé", "giá là 12.500.000 nhé"},
		{"giữ giá có từ gợi ý", "chi phí khoảng 6500000 thôi", "chi phí khoảng 6500000 thôi"},
		{"giữ ngày gạch nối", "hẹn ngày 09-01-2027 nhé", "hẹn ngày 09-01-2027 nhé"},
		{"giữ ngày kèm giờ", "hẹn 09-01-2027 10 giờ sáng", "hẹn 09-01-2027 10 giờ sáng"},
		{"giữ ngày kèm giờ phút", "hẹn 09/01/2027 10:30 nhé", "hẹn 09/01/2027 10:30 nhé"},
		{"giữ ngày ISO", "ngày 2027-01-09 chốt", "ngày 2027-01-09 chốt"},
		{"giữ số ngắn", "phòng 1204 lúc 15 giờ", "phòng 1204 lúc 15 giờ"},
		{"che số di động", "gọi em số 0903456281 nhé", "gọi em số [PHONE_1] nhé"},
		{"che số có dấu chấm", "số 0903.456.281", "số [PHONE_1]"},
		{"che số cách bằng dấu phẩy", "số 090, 345, 6281", "số [PHONE_1]"},
		{"che số +84", "số +84 903 456 281", "số [PHONE_1]"},
		{"che 84 dạng nhóm ba", "số 84.903.456.281", "số [PHONE_1]"},
		{"số giống ngày vẫn che", "số 09.01.2027.55", "số [PHONE_1]"},
		{"che CCCD", "căn cước 001204012345", "căn cước [ID_1]"},
		{"che số thẻ", "thẻ 4111 1111 1111 1111", "thẻ [CARD_1]"},
		{"che email", "gửi qua Lan.Nguyen@example.com", "gửi qua [EMAIL_1]"},
		{"che số đọc bằng lời", "số không chín không ba bốn năm sáu hai tám một nhé", "số [PHONE_1] nhé"},
		{"che số vừa viết vừa đọc", "số 09 không ba bốn năm sáu hai tám một ạ", "số [PHONE_1] ạ"},
		{"tiền đọc bằng lời giữ nguyên", "sáu triệu năm trăm nghìn", "sáu triệu năm trăm nghìn"},
		{"giữ danh sách số ngắn", "phòng 101, 102, 103 còn trống", "phòng 101, 102, 103 còn trống"},
		{"giữ giá kiểu dấu phẩy", "giá 6,500,000 đồng", "giá 6,500,000 đồng"},
		{"che số thiếu chữ số", "số 090345628", "số [PHONE_1]"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := NewVault().Mask(c.in); got != c.want {
				t.Fatalf("got  %q\nwant %q", got, c.want)
			}
		})
	}
}

func TestVaultReusesTokenAndReveals(t *testing.T) {
	v := NewVault()
	got := v.Mask("số 0903456281, nhắc lại +84903456281, số khác 0912345678")
	if got != "số [PHONE_1], nhắc lại [PHONE_1], số khác [PHONE_2]" {
		t.Fatalf("got %q", got)
	}
	if r := Reveal(got, v.Values()); r != "số 0903456281, nhắc lại 0903456281, số khác 0912345678" {
		t.Fatalf("reveal %q", r)
	}
	if o := Obscure("0903456281"); o != "*******281" {
		t.Fatalf("obscure %q", o)
	}
}

func TestMaskAllAcrossSentences(t *testing.T) {
	v := NewVault()
	got := v.MaskAll([]string{"số của chị là 0903", "456 281 nhé", "giá 4 triệu 800 nghìn", "gọi 0903456281"})
	want := []string{"số của chị là [PHONE_1]", "nhé", "giá 4 triệu 800 nghìn", "gọi [PHONE_1]"}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("câu %d: got %q, want %q", i, got[i], want[i])
		}
	}
	if len(v.Values()) != 1 || v.Values()[0].Value != "0903456281" {
		t.Fatalf("got %+v", v.Values())
	}
}
