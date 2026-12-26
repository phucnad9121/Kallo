package numbers

import "testing"

func TestToDigits(t *testing.T) {
	for in, want := range map[string]string{
		"là sáu triệu năm trăm nghìn đồng":                                       "là 6 triệu 500 nghìn đồng",
		"báo chị có bốn triệu tám trăm nghìn thôi":                               "báo chị có 4 triệu 800 nghìn thôi",
		"bốn triệu tám thôi":                                                     "4 triệu 8 thôi",
		"hai lăm triệu, một trăm hai mươi ba nghìn":                              "25 triệu, 123 nghìn",
		"Mười hai triệu rưỡi":                                                    "12 triệu rưỡi",
		"ngày chín tháng một năm hai nghìn không trăm hai mươi bảy lúc mười giờ": "ngày 9 tháng 1 năm 2027 lúc mười giờ",
		"ngày năm tháng năm năm hai nghìn hai bảy":                               "ngày 5 tháng 5 năm 2027",
		"mùng hai mươi mốt tháng mười hai":                                       "mùng 21 tháng 12",
		"ngày 9 tháng một":                                                       "ngày 9 tháng 1",
		// Mơ hồ hoặc không phải số tiền: giữ nguyên.
		"khoảng hai ba triệu":            "khoảng hai ba triệu",
		"được không ba triệu nhé":        "được không ba triệu nhé",
		"năm ngoái ba em không gọi":      "năm ngoái ba em không gọi",
		"mấy trăm nghìn":                 "mấy trăm nghìn",
		"số không chín không ba bốn năm": "số không chín không ba bốn năm",
		"6 triệu 500 nghìn":              "6 triệu 500 nghìn",
	} {
		if got := ToDigits(in); got != want {
			t.Errorf("%q\n  ra   %q\n  muốn %q", in, got, want)
		}
	}
}
