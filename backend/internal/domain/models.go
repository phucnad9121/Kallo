package domain

import "time"

type User struct {
	ID           string `json:"id"`
	TenantID     string `json:"tenant_id"`
	Email        string `json:"email"`
	PasswordHash string `json:"-"`
	Role         string `json:"role"` // admin | supervisor | agent
}

// Agent là hồ sơ nhân viên tổng đài: tài khoản đăng nhập (users) gắn với một máy nhánh.
type Agent struct {
	ID        string `json:"id"`
	TenantID  string `json:"tenant_id"`
	UserID    string `json:"user_id"`
	Name      string `json:"name"`
	Email     string `json:"email"`
	Role      string `json:"role"` // agent | supervisor
	Extension string `json:"extension"`
}

type Extension struct {
	ID          string `json:"id"`
	TenantID    string `json:"tenant_id"`
	Number      string `json:"number"`
	DisplayName string `json:"display_name"`
	Password    string `json:"-"`
	Active      bool   `json:"active"`
	// ExternalUserID là ID user bên CRM được gắn với máy nhánh này (trống = máy nhánh nội bộ).
	ExternalUserID string `json:"external_user_id,omitempty"`
	// RingTimeout là số giây đổ chuông trước khi bỏ cuộc (0 = mặc định 30).
	RingTimeout int `json:"ring_timeout"`
}

// BlacklistEntry là một số điện thoại bị chặn của tenant.
type BlacklistEntry struct {
	TenantID  string    `json:"-"`
	Number    string    `json:"number"`
	Reason    string    `json:"reason"`
	CreatedAt time.Time `json:"created_at"`
}

type Queue struct {
	ID       string   `json:"id"`
	TenantID string   `json:"tenant_id"`
	Name     string   `json:"name"`
	Strategy string   `json:"strategy"`
	Members  []string `json:"members,omitempty"`
}

type CallLog struct {
	ID            string    `json:"id"`
	TenantID      string    `json:"tenant_id"`
	LinkedID      string    `json:"linked_id"`
	Direction     string    `json:"direction"`
	Caller        string    `json:"caller"`
	Callee        string    `json:"callee"`
	AgentID       string    `json:"agent_id,omitempty"`
	// SipCallID là SIP Call-ID chân trình duyệt của máy nhánh xử lý cuộc gọi; hệ thống ngoài (CRM)
	// dùng nó để ghép ghi chú lưu từ softphone (CallInfo.sipCallId) với CDR này.
	SipCallID     string    `json:"sip_call_id,omitempty"`
	QueueID       string    `json:"queue_id,omitempty"`
	Disposition   string    `json:"disposition"`
	Duration      int       `json:"duration"`
	Billsec       int       `json:"billsec"`
	RecordingPath string    `json:"recording_path,omitempty"`
	EndedAt       time.Time `json:"ended_at"`
}

type CallFilter struct {
	TenantID    string
	Caller      string
	Callee      string
	Disposition string
	AgentID     string
	Since       time.Time // ended_at >= Since (zero = không lọc), dùng cho đối soát CRM
	Until       time.Time // ended_at < Until (zero = không lọc)
	Page        int
	PageSize    int
}

// APIKey là khóa máy-với-máy cho hệ thống ngoài (CRM) theo tenant. Chỉ lưu SHA-256 của khóa;
// khóa gốc chỉ trả về một lần lúc tạo.
type APIKey struct {
	ID         string     `json:"id"`
	TenantID   string     `json:"tenant_id"`
	Name       string     `json:"name"`
	Prefix     string     `json:"prefix"` // vài ký tự đầu để nhận diện trên giao diện
	Hash       string     `json:"-"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at,omitempty"`
}

// WebhookEndpoint là URL hệ thống ngoài đăng ký nhận sự kiện (call.ended, call.ai_done).
// PrevSecret còn hiệu lực tới PrevExpiresAt sau khi xoay vòng, để bên nhận kịp cập nhật.
type WebhookEndpoint struct {
	ID            string    `json:"id"`
	TenantID      string    `json:"tenant_id"`
	URL           string    `json:"url"`
	Events        []string  `json:"events"`
	Secret        string    `json:"-"`
	PrevSecret    string    `json:"-"`
	PrevExpiresAt time.Time `json:"-"`
	CreatedAt     time.Time `json:"created_at"`
}
