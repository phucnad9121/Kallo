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
	Page        int
	PageSize    int
}
