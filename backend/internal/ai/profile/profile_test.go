package profile

import "testing"

func TestDefaultIsValid(t *testing.T) {
	p := Default()
	if err := p.Validate(); err != nil {
		t.Fatal(err)
	}
}

func TestValidateRejects(t *testing.T) {
	for name, edit := range map[string]func(*Profile){
		"khóa trùng":     func(p *Profile) { p.Criteria = append(p.Criteria, p.Criteria[0]) },
		"khóa có dấu":    func(p *Profile) { p.Fields = []Item{{Key: "dịch vụ", Label: "x"}} },
		"thiếu nhãn":     func(p *Profile) { p.Fields = []Item{{Key: "service"}} },
		"giá âm":         func(p *Profile) { p.Prices = []Price{{"x", -1}} },
		"sai người nói":  func(p *Profile) { p.Alerts[0].Speaker = "boss" },
		"mã hồ sơ trống": func(p *Profile) { p.ID = "" },
	} {
		p := Default()
		edit(&p)
		if p.Validate() == nil {
			t.Errorf("%s: phải bị từ chối", name)
		}
	}
}
