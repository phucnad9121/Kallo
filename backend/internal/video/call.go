// Package video quản lý gọi video 1-1 qua LiveKit: trạng thái cuộc gọi, kho lưu, token và phòng.
// Thiết kế: phần "Gọi video 1-1" trong docs/PBX_CALL_CONTROLS.md.
package video

import (
	"encoding/json"
	"errors"
	"time"
)

// Trạng thái cuộc gọi (khớp VideoCallStatus trong contracts/openapi.yaml).
const (
	Waiting = "waiting"
	Active  = "active"
	Ended   = "ended"
	Expired = "expired"
)

// Lý do kết thúc.
const (
	ReasonHangup      = "hangup"
	ReasonCancelled   = "cancelled"
	ReasonEmpty       = "empty"
	ReasonMaxDuration = "max_duration"
	ReasonServerLost  = "server_lost"
)

// Định danh trong phòng cố định theo vai: mở tab thứ hai sẽ thay tab cũ.
const (
	RoleAgent = "agent"
	RoleGuest = "guest"
)

const (
	InviteTTL   = 24 * time.Hour
	MaxDuration = 120 * time.Minute
)

var (
	ErrNotFound    = errors.New("video call not found")
	ErrGone        = errors.New("video call ended or expired")
	ErrBusy        = errors.New("too many concurrent video rooms")
	ErrInOtherRoom = errors.New("already in another video room")
	ErrUnavailable = errors.New("video server unavailable")
)

// Peer là phiên trong phòng của một bên. SID đổi mỗi lần vào lại.
type Peer struct {
	SID      string `json:"sid,omitempty"`      // rỗng = không ở trong phòng
	JoinedMs int64  `json:"joined,omitempty"`   // giờ vào của phiên mới nhất từng thấy
	LeftSID  string `json:"left_sid,omitempty"` // phiên đã rời, để bỏ webhook "vào" tới muộn
}

func (p *Peer) join(sid string, ms int64) bool {
	if sid == "" || sid == p.SID || sid == p.LeftSID || ms < p.JoinedMs {
		return false
	}
	p.SID, p.JoinedMs = sid, ms
	return true
}

func (p *Peer) leave(sid string, ms int64) bool {
	if ms >= p.JoinedMs {
		p.LeftSID = sid
	}
	if sid == "" || p.SID != sid {
		return false
	}
	p.SID = ""
	return true
}

type Peers struct {
	Agent Peer `json:"agent"`
	Guest Peer `json:"guest"`
}

// Call là một cuộc gọi video. ID đồng thời là tên phòng LiveKit.
type Call struct {
	ID              string
	TenantID        string
	CreatedBy       string
	GuestName       string
	Status          string
	EndReason       string
	InviteHash      string
	InviteExpiresAt time.Time
	CreatedAt       time.Time
	StartedAt       *time.Time
	EndedAt         *time.Time
	RoomSID         string
	Peers           Peers
	AutoPaused      bool
}

func (c Call) Live() bool         { return c.Status == Waiting || c.Status == Active }
func (c Call) AgentPresent() bool { return c.Peers.Agent.SID != "" }
func (c Call) GuestPresent() bool { return c.Peers.Guest.SID != "" }

// Duration là số giây từ lúc đủ hai bên tới khi kết thúc.
func (c Call) Duration() int {
	if c.StartedAt == nil || c.EndedAt == nil {
		return 0
	}
	return int(c.EndedAt.Sub(*c.StartedAt).Seconds())
}

// MarshalJSON trả đúng schema VideoCall; không lộ mã băm và mã phiên.
func (c Call) MarshalJSON() ([]byte, error) {
	return json.Marshal(struct {
		ID              string     `json:"id"`
		TenantID        string     `json:"tenant_id"`
		CreatedBy       string     `json:"created_by"`
		GuestName       string     `json:"guest_name,omitempty"`
		Status          string     `json:"status"`
		EndReason       string     `json:"end_reason,omitempty"`
		AgentPresent    bool       `json:"agent_present"`
		GuestPresent    bool       `json:"guest_present"`
		InviteExpiresAt time.Time  `json:"invite_expires_at"`
		CreatedAt       time.Time  `json:"created_at"`
		StartedAt       *time.Time `json:"started_at,omitempty"`
		EndedAt         *time.Time `json:"ended_at,omitempty"`
		Duration        int        `json:"duration"`
	}{c.ID, c.TenantID, c.CreatedBy, c.GuestName, c.Status, c.EndReason, c.AgentPresent(), c.GuestPresent(),
		c.InviteExpiresAt, c.CreatedAt, c.StartedAt, c.EndedAt, c.Duration()})
}

func (c *Call) peer(role string) *Peer {
	switch role {
	case RoleAgent:
		return &c.Peers.Agent
	case RoleGuest:
		return &c.Peers.Guest
	}
	return nil
}

// Các hàm chuyển trạng thái trả true nếu có thay đổi; gọi lặp lại hoặc sai thứ tự không làm hỏng dữ liệu.

// OpenRoom ghi nhận lần mở phòng mới; người của lần mở trước không còn ở đó.
func (c *Call) OpenRoom(sid string) bool {
	if !c.Live() || c.RoomSID == sid {
		return false
	}
	c.RoomSID = sid
	c.Peers.Agent.SID, c.Peers.Guest.SID = "", ""
	return true
}

func (c *Call) Joined(roomSID, role, sid string, joinedMs int64, now time.Time) bool {
	p := c.peer(role)
	if p == nil || !c.Live() || roomSID != c.RoomSID || !p.join(sid, joinedMs) {
		return false
	}
	if c.Status == Waiting && c.AgentPresent() && c.GuestPresent() {
		c.Status, c.StartedAt = Active, &now
	}
	return true
}

func (c *Call) Left(roomSID, role, sid string, joinedMs int64) bool {
	p := c.peer(role)
	return p != nil && c.Live() && roomSID == c.RoomSID && p.leave(sid, joinedMs)
}

// RoomClosed: phòng đã đóng. Đang chờ thì link vẫn dùng được, chỉ xóa hiện diện.
func (c *Call) RoomClosed(roomSID, reason string, now time.Time) bool {
	if !c.Live() || roomSID != c.RoomSID {
		return false
	}
	if c.Status == Active {
		return c.End(reason, now)
	}
	changed := c.AgentPresent() || c.GuestPresent()
	c.Peers.Agent.SID, c.Peers.Guest.SID = "", ""
	return changed
}

// End kết thúc cuộc gọi. Cuộc chưa từng đủ hai bên luôn tính là hủy.
func (c *Call) End(reason string, now time.Time) bool {
	if !c.Live() {
		return false
	}
	if c.Status == Waiting {
		reason = ReasonCancelled
	}
	c.finish(Ended, reason, now)
	return true
}

func (c *Call) ExpireIfDue(now time.Time) bool {
	if c.Status != Waiting || now.Before(c.InviteExpiresAt) {
		return false
	}
	c.finish(Expired, "", now)
	return true
}

func (c *Call) finish(status, reason string, now time.Time) {
	c.Status, c.EndReason, c.EndedAt = status, reason, &now
	c.Peers.Agent.SID, c.Peers.Guest.SID = "", ""
}
