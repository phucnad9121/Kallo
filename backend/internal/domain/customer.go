package domain

import "time"

// Customer là một khách trong danh bạ chung của tenant; Phone chỉ gồm chữ số, dạng 0xxxxxxxxx.
type Customer struct {
	ID        string         `json:"id"`
	TenantID  string         `json:"-"`
	Phone     string         `json:"phone"`
	Name      string         `json:"name"`
	Company   string         `json:"company"`
	Email     string         `json:"email"`
	Tier      string         `json:"tier"`
	CreatedAt time.Time      `json:"created_at"`
	Notes     []CustomerNote `json:"notes"`
}

// CustomerNote là một ghi chú chăm sóc, mới nhất đứng trước.
type CustomerNote struct {
	ID        string    `json:"id"`
	Text      string    `json:"text"`
	CreatedBy string    `json:"created_by"`
	CreatedAt time.Time `json:"created_at"`
}

// CallbackDone ghi nhận một cuộc gọi nhỡ đã được gọi lại.
type CallbackDone struct {
	By string
	At time.Time
}
