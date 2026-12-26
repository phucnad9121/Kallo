// Package provider gom phần dùng chung khi gọi dịch vụ AI bên ngoài: phân loại lỗi và thời gian chờ.
package provider

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"time"
)

// APIError là phản hồi lỗi của nhà cung cấp.
type APIError struct {
	Provider   string
	Status     int
	Message    string
	RetryAfter time.Duration // 0 = nhà cung cấp không nói
}

func (e *APIError) Error() string {
	return fmt.Sprintf("%s returned status %d: %s", e.Provider, e.Status, e.Message)
}

// PermanentError bọc lỗi mà thử lại cũng vô ích (file hỏng, khóa sai).
type PermanentError struct{ Err error }

func (e *PermanentError) Error() string { return e.Err.Error() }
func (e *PermanentError) Unwrap() error { return e.Err }

// Permanent đánh dấu lỗi không nên thử lại.
func Permanent(err error) error { return &PermanentError{Err: err} }

// IsPermanent: lỗi 4xx (trừ 408, 409, 429) và lỗi đã đánh dấu.
func IsPermanent(err error) bool {
	var p *PermanentError
	if errors.As(err, &p) {
		return true
	}
	var a *APIError
	if errors.As(err, &a) {
		return a.Status >= 400 && a.Status < 500 && a.Status != http.StatusRequestTimeout &&
			a.Status != http.StatusConflict && a.Status != http.StatusTooManyRequests
	}
	return false
}

// RetryAfter trả thời gian nhà cung cấp yêu cầu chờ, 0 nếu không có.
func RetryAfter(err error) time.Duration {
	var a *APIError
	if errors.As(err, &a) {
		return a.RetryAfter
	}
	return 0
}

// CheckResponse đọc thân phản hồi; trạng thái khác 200 thành APIError (thông báo cắt ngắn để không tràn log).
func CheckResponse(name string, resp *http.Response) ([]byte, error) {
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 32<<20))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode == http.StatusOK {
		return raw, nil
	}
	msg := []rune(string(raw))
	if len(msg) > 300 {
		msg = msg[:300]
	}
	e := &APIError{Provider: name, Status: resp.StatusCode, Message: string(msg)}
	if s, err := strconv.ParseFloat(resp.Header.Get("Retry-After"), 64); err == nil && s > 0 {
		e.RetryAfter = time.Duration(s * float64(time.Second))
	}
	return nil, e
}
