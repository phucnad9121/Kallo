package tenancy

import "testing"

func TestNamesAndParsing(t *testing.T) {
	if got := Endpoint("acme", "101"); got != "101@acme.kallo.local" {
		t.Fatalf("Endpoint = %s", got)
	}
	if TokenAuthID("acme", "101") != "tok-acme-101" || AuthID("acme", "101") != "acme-101" {
		t.Fatal("tên auth sai")
	}
	cases := map[string][3]string{
		"PJSIP/101@acme.kallo.local-0000002a":    {"acme", "101", "true"},
		"PJSIP/101@my-shop.kallo.local-0000002a": {"my-shop", "101", "true"},
		"PJSIP/102@my-shop.kallo.local":          {"my-shop", "102", "true"},
		"PJSIP/102-00000002":                     {"default", "102", "true"},
		"PJSIP/viettel-trunk-00000003":           {"default", "viettel", "true"},
		"Local/1900@ivr-main-00000001;1":         {"", "", "false"},
	}
	for ch, want := range cases {
		tn, ext, ok := ParseChannel(ch)
		if tn != want[0] || ext != want[1] || (ok && want[2] != "true") || (!ok && want[2] != "false") {
			t.Errorf("ParseChannel(%q) = %q %q %v, muốn %v", ch, tn, ext, ok, want)
		}
	}
	if tn, ext := ParseEndpoint("103"); tn != Default || ext != "103" {
		t.Errorf("tên cũ không domain phải thuộc tenant mặc định: %s %s", tn, ext)
	}
	if !Valid("my-shop") || Valid("My_Shop") || Valid("-x") {
		t.Error("Valid sai")
	}
}

func TestDomainSuffix(t *testing.T) {
	defer SetDomainSuffix("kallo.local")
	SetDomainSuffix("Sip.Kallo.VN.")
	if Domain("acme") != "acme.sip.kallo.vn" {
		t.Fatalf("Domain = %s", Domain("acme"))
	}
	if tn, ext, _ := ParseChannel("PJSIP/101@acme.sip.kallo.vn-01"); tn != "acme" || ext != "101" {
		t.Fatalf("parse với suffix mới: %s %s", tn, ext)
	}
}
