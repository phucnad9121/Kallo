// Package tenancy gom quy ước đặt tên tách tenant ở tầng Asterisk.
//
// Mỗi tenant có một domain SIP "<tenant>.<suffix>" (mặc định suffix kallo.local). Máy nhánh 101
// của tenant "acme" là endpoint/aor "101@acme.kallo.local": PJSIP nhận diện theo user@domain
// trong header From, nên hai tenant cùng có số 101 mà không lẫn nhau. Người dùng vẫn bấm 101.
package tenancy

import (
	"regexp"
	"strings"
)

// Default là tenant mặc định khi hệ thống chạy một doanh nghiệp.
const Default = "default"

// suffix là phần đuôi domain SIP, đặt bằng SetDomainSuffix từ SIP_DOMAIN_SUFFIX.
var suffix = "kallo.local"

var reTenant = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$`)

// SetDomainSuffix đổi đuôi domain SIP (gọi một lần lúc khởi động).
func SetDomainSuffix(s string) {
	if s = strings.Trim(strings.ToLower(s), ". "); s != "" {
		suffix = s
	}
}

// DomainSuffix trả đuôi domain hiện dùng.
func DomainSuffix() string { return suffix }

// Valid cho biết tenantID dùng được trong tên endpoint/domain (chữ thường, số, gạch nối).
func Valid(tenantID string) bool { return reTenant.MatchString(tenantID) }

// Domain trả domain SIP của tenant, ví dụ "acme.kallo.local".
func Domain(tenantID string) string { return tenantID + "." + suffix }

// Endpoint trả tên endpoint/aor PJSIP của máy nhánh, ví dụ "101@acme.kallo.local".
func Endpoint(tenantID, ext string) string { return ext + "@" + Domain(tenantID) }

// AuthID và TokenAuthID là tên đối tượng auth cố định và auth voice-token (khóa AstDB kallo/auth).
func AuthID(tenantID, ext string) string      { return tenantID + "-" + ext }
func TokenAuthID(tenantID, ext string) string { return "tok-" + tenantID + "-" + ext }

// ParseEndpoint tách "101@acme.kallo.local" thành ("acme", "101"). Tên cũ không có domain
// ("101") được coi là tenant mặc định.
func ParseEndpoint(name string) (tenantID, ext string) {
	user, host, ok := strings.Cut(name, "@")
	if !ok {
		return Default, name
	}
	if t, found := strings.CutSuffix(host, "."+suffix); found && t != "" {
		return t, user
	}
	return Default, user
}

// ParseChannel tách tenant và máy nhánh từ tên kênh hoặc thiết bị Asterisk:
// "PJSIP/101@acme.kallo.local-0000002a" hoặc "PJSIP/101@acme.kallo.local" -> ("acme", "101").
// ok=false nếu không phải kênh PJSIP của máy nhánh (ví dụ trunk, Local).
func ParseChannel(channel string) (tenantID, ext string, ok bool) {
	rest, found := strings.CutPrefix(channel, "PJSIP/")
	if !found || rest == "" {
		return "", "", false
	}
	if strings.Contains(rest, "@") {
		// Hậu tố kênh "-xxxxxxxx" đứng sau domain; domain có thể chứa gạch nối nên cắt từ phải.
		if i := strings.LastIndexByte(rest, '-'); i > strings.IndexByte(rest, '@') && isHex(rest[i+1:]) {
			rest = rest[:i]
		}
		t, e := ParseEndpoint(rest)
		return t, e, true
	}
	if i := strings.IndexByte(rest, '-'); i > 0 {
		rest = rest[:i]
	}
	return Default, rest, true
}

func isHex(s string) bool {
	if s == "" {
		return false
	}
	for _, c := range s {
		if !strings.ContainsRune("0123456789abcdef", c) {
			return false
		}
	}
	return true
}

// QueueName trả tên queue trong Asterisk: tenant mặc định giữ tên cũ ("sales"), tenant khác
// có tiền tố ("acme-sales") để không dùng chung hàng đợi.
func QueueName(tenantID, name string) string {
	if tenantID == Default || tenantID == "" {
		return name
	}
	return tenantID + "-" + name
}
