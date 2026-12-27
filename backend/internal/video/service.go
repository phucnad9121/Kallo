package video

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log/slog"
	"sync"
	"time"
)

// Rooms là phần LiveKit mà Service cần (LiveKit hiện thực).
type Rooms interface {
	CreateRoom(ctx context.Context, name string) (Room, error)
	DeleteRoom(ctx context.Context, name string) error
	ListRooms(ctx context.Context) ([]Room, error)
	JoinToken(room, role, name string) string
	ParseWebhook(authHeader string, body []byte) (Event, error)
}

// Service điều phối kho lưu và LiveKit. Chỉ một backend chạy nên khóa trong tiến trình là đủ.
type Service struct {
	Store     Store
	Rooms     Rooms
	PublicURL string // địa chỉ WebSocket LiveKit trả cho trình duyệt
	LinkBase  string // gốc của link mời, https://<tên miền>
	MaxActive int
	Logger    *slog.Logger
	Now       func() time.Time
	// OnChange được gọi sau mỗi thay đổi hiện diện/trạng thái (phát video.updated).
	OnChange func(Call)
	// Pause/Resume tạm dừng và mở lại nhận cuộc của người tạo. Pause trả false nếu họ đã tự nghỉ.
	Pause  func(ctx context.Context, c Call) (bool, error)
	Resume func(ctx context.Context, c Call) error

	joinMu   sync.Mutex // đếm phòng và tạo phòng phải liền nhau
	agentMu  sync.Mutex // tạm dừng/mở lại queue theo đúng thứ tự
	failMu   sync.Mutex
	failures int             // số lần liên tiếp không gọi được LiveKit khi đối chiếu
	orphans  map[string]bool // phòng cần xóa nhưng lần trước chưa xóa được
}

func randHex(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}

func hashInvite(invite string) string {
	sum := sha256.Sum256([]byte(invite))
	return hex.EncodeToString(sum[:])
}

func (s *Service) unavailable(err error) error {
	s.Logger.Warn("livekit request failed", "error", err)
	return ErrUnavailable
}

func (s *Service) changed(c Call) {
	if s.OnChange != nil {
		s.OnChange(c)
	}
}

// Create tạo cuộc gọi và trả link mời; mã mời gốc không được lưu.
func (s *Service) Create(ctx context.Context, tenantID, userID string) (Call, string, error) {
	if _, err := s.Rooms.ListRooms(ctx); err != nil {
		return Call{}, "", s.unavailable(err) // đừng phát link không dùng được
	}
	now, invite := s.Now().UTC(), randHex(32)
	c := Call{ID: "vc_" + randHex(12), TenantID: tenantID, CreatedBy: userID, Status: Waiting,
		InviteHash: hashInvite(invite), CreatedAt: now, InviteExpiresAt: now.Add(InviteTTL)}
	if err := s.Store.Create(c); err != nil {
		return Call{}, "", err
	}
	s.changed(c)
	return c, s.LinkBase + "/v#" + invite, nil
}

// Join là thông tin trình duyệt cần để vào phòng.
type Join struct {
	URL   string `json:"url"`
	Token string `json:"token"`
}

func (s *Service) JoinGuest(ctx context.Context, invite, name string) (Join, error) {
	c, err := s.Store.GetByInvite(hashInvite(invite))
	if err != nil {
		return Join{}, err
	}
	return s.join(ctx, c, RoleGuest, name)
}

func (s *Service) JoinAgent(ctx context.Context, c Call, name string) (Join, error) {
	pending, err := s.Store.Pending()
	if err != nil {
		return Join{}, err
	}
	for _, o := range pending {
		if o.ID != c.ID && o.TenantID == c.TenantID && o.CreatedBy == c.CreatedBy && o.AgentPresent() {
			return Join{}, ErrInOtherRoom
		}
	}
	return s.join(ctx, c, RoleAgent, name)
}

func (s *Service) join(ctx context.Context, c Call, role, name string) (Join, error) {
	if c.ExpireIfDue(s.Now()) {
		if _, err := s.apply(ctx, c.ID, func(c *Call) bool { return c.ExpireIfDue(s.Now().UTC()) }); err != nil {
			return Join{}, err
		}
	}
	if !c.Live() {
		return Join{}, ErrGone
	}
	s.joinMu.Lock()
	defer s.joinMu.Unlock()
	rooms, err := s.Rooms.ListRooms(ctx)
	if err != nil {
		return Join{}, s.unavailable(err)
	}
	others := 0
	for _, r := range rooms {
		if r.Name != c.ID {
			others++
		}
	}
	if others >= s.MaxActive {
		return Join{}, ErrBusy
	}
	room, err := s.Rooms.CreateRoom(ctx, c.ID)
	if err != nil {
		return Join{}, s.unavailable(err)
	}
	live := false
	if _, _, err = s.Store.Update(c.ID, func(c *Call) bool {
		live = c.Live()
		opened, renamed := c.OpenRoom(room.SID), live && role == RoleGuest && c.GuestName != name
		if renamed {
			c.GuestName = name
		}
		return opened || renamed
	}); err != nil {
		return Join{}, err
	}
	if !live { // vừa bị kết thúc trong lúc mở phòng
		s.deleteRoom(ctx, c.ID)
		return Join{}, ErrGone
	}
	return Join{URL: s.PublicURL, Token: s.Rooms.JoinToken(c.ID, role, name)}, nil
}

// End kết thúc ngay trong DB; LiveKit lỗi thì phòng được xóa lại ở lần đối chiếu sau.
func (s *Service) End(ctx context.Context, id string) (Call, error) {
	return s.apply(ctx, id, func(c *Call) bool { return c.End(ReasonHangup, s.Now().UTC()) })
}

// apply cập nhật, phát sự kiện, xóa phòng khi vừa kết thúc và đồng bộ trạng thái nhận cuộc của nhân viên.
func (s *Service) apply(ctx context.Context, id string, fn func(*Call) bool) (Call, error) {
	c, changed, err := s.Store.Update(id, fn)
	if err != nil || !changed {
		return c, err
	}
	s.changed(c)
	if !c.Live() {
		s.deleteRoom(ctx, id)
	}
	s.syncAgent(ctx, id)
	return c, nil
}

func (s *Service) deleteRoom(ctx context.Context, id string) {
	err := s.Rooms.DeleteRoom(ctx, id)
	s.failMu.Lock()
	defer s.failMu.Unlock()
	if err == nil {
		delete(s.orphans, id)
		return
	}
	if s.orphans == nil {
		s.orphans = map[string]bool{}
	}
	s.orphans[id] = true
	s.Logger.Warn("delete livekit room failed, will retry", "room", id, "error", err)
}

// syncAgent đưa trạng thái nhận cuộc về đúng với việc nhân viên có đang ở trong phòng hay không.
func (s *Service) syncAgent(ctx context.Context, id string) {
	if s.Pause == nil || s.Resume == nil {
		return
	}
	s.agentMu.Lock()
	defer s.agentMu.Unlock()
	c, err := s.Store.Get(id)
	if err != nil {
		return
	}
	want := c.Live() && c.AgentPresent()
	var done bool
	switch {
	case want: // gọi lại khi đã tạm dừng cũng được: khôi phục cờ trong bộ nhớ sau khi backend khởi động lại
		done, err = s.Pause(ctx, c)
		if done == c.AutoPaused {
			done = false
		}
	case c.AutoPaused:
		err = s.Resume(ctx, c)
		done = err == nil
	}
	if err != nil {
		s.Logger.Warn("sync agent pause for video failed, will retry", "call_id", id, "error", err)
		return
	}
	if done {
		_, _, _ = s.Store.Update(id, func(c *Call) bool { c.AutoPaused = want; return true })
	}
}

// HandleWebhook xử lý một webhook LiveKit. Phòng lạ hoặc sự kiện không dùng thì bỏ qua.
func (s *Service) HandleWebhook(ctx context.Context, ev Event) error {
	p, now := ev.Participant, s.Now().UTC()
	var fn func(*Call) bool
	switch ev.Event {
	case "participant_joined":
		fn = func(c *Call) bool { return c.Joined(ev.Room.SID, p.Identity, p.SID, ev.joinedMs(), now) }
	case "participant_left", "participant_connection_aborted":
		fn = func(c *Call) bool { return c.Left(ev.Room.SID, p.Identity, p.SID, ev.joinedMs()) }
	case "room_finished":
		fn = func(c *Call) bool { return c.RoomClosed(ev.Room.SID, ReasonEmpty, now) }
	default:
		return nil
	}
	_, err := s.apply(ctx, ev.Room.Name, fn)
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	return err
}

// SweepInterval: hai lần đối chiếu lỗi liên tiếp thì coi như mất máy chủ video.
const SweepInterval = 30 * time.Second

// Sweep đóng cuộc hết hạn, quá giờ hoặc mất phòng; bù webhook bị mất và lần đồng bộ queue bị lỗi.
func (s *Service) Sweep(ctx context.Context) {
	calls, err := s.Store.Pending() // đọc trước khi hỏi LiveKit: phòng không có trong danh sách là đã mất thật
	if err != nil {
		s.Logger.Warn("video sweep failed", "error", err)
		return
	}
	s.failMu.Lock()
	retry := make([]string, 0, len(s.orphans))
	for id := range s.orphans {
		retry = append(retry, id)
	}
	s.failMu.Unlock()
	if len(calls) == 0 && len(retry) == 0 {
		return
	}
	alive := map[string]bool{}
	rooms, err := s.Rooms.ListRooms(ctx)
	s.failMu.Lock()
	if err != nil {
		s.failures++
	} else {
		s.failures = 0
	}
	known := err == nil || s.failures >= 2
	s.failMu.Unlock()
	for _, r := range rooms {
		alive[r.Name] = true
	}
	for _, c := range calls {
		now := s.Now().UTC()
		if _, err := s.apply(ctx, c.ID, func(cur *Call) bool {
			switch {
			case cur.ExpireIfDue(now):
				return true
			case cur.Status == Active && now.Sub(*cur.StartedAt) >= MaxDuration:
				return cur.End(ReasonMaxDuration, now)
			case known && !alive[c.ID] && cur.RoomSID == c.RoomSID && cur.RoomSID != "":
				return cur.RoomClosed(cur.RoomSID, ReasonServerLost, now)
			}
			return false
		}); err != nil {
			s.Logger.Warn("video sweep call failed", "call_id", c.ID, "error", err)
		}
		s.syncAgent(ctx, c.ID)
	}
	for _, id := range retry {
		s.deleteRoom(ctx, id)
	}
}
