package video

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 1, 8, 0, 0, 0, time.UTC)

func liveCall() Call {
	return Call{ID: "vc_1", TenantID: "t1", CreatedBy: "u1", Status: Waiting, RoomSID: "R1", CreatedAt: t0, InviteExpiresAt: t0.Add(InviteTTL)}
}

func TestTransitions(t *testing.T) {
	activeCall := func() Call {
		c := liveCall()
		c.Joined("R1", RoleGuest, "G1", 1, t0)
		c.Joined("R1", RoleAgent, "A1", 2, t0)
		return c
	}
	cases := []struct {
		name           string
		start          func() Call
		do             func(*Call) bool
		changed        bool
		status, reason string
	}{
		{"một bên vào vẫn chờ", liveCall, func(c *Call) bool { return c.Joined("R1", RoleGuest, "G1", 1, t0) }, true, Waiting, ""},
		{"đủ hai bên", func() Call { c := liveCall(); c.Joined("R1", RoleGuest, "G1", 1, t0); return c },
			func(c *Call) bool { return c.Joined("R1", RoleAgent, "A1", 2, t0) }, true, Active, ""},
		{"một bên rớt vẫn active", activeCall, func(c *Call) bool { return c.Left("R1", RoleGuest, "G1", 1) }, true, Active, ""},
		{"kết thúc", activeCall, func(c *Call) bool { return c.End(ReasonHangup, t0) }, true, Ended, ReasonHangup},
		{"hủy khi chờ", liveCall, func(c *Call) bool { return c.End(ReasonHangup, t0) }, true, Ended, ReasonCancelled},
		{"phòng trống khi active", activeCall, func(c *Call) bool { return c.RoomClosed("R1", ReasonEmpty, t0) }, true, Ended, ReasonEmpty},
		{"phòng trống khi chờ giữ link", liveCall, func(c *Call) bool { return c.RoomClosed("R1", ReasonEmpty, t0) }, false, Waiting, ""},
		{"room_finished của lần mở cũ", activeCall, func(c *Call) bool { return c.RoomClosed("R0", ReasonEmpty, t0) }, false, Active, ""},
		{"hết hạn", liveCall, func(c *Call) bool { return c.ExpireIfDue(t0.Add(InviteTTL)) }, true, Expired, ""},
		{"chưa hết hạn", liveCall, func(c *Call) bool { return c.ExpireIfDue(t0.Add(InviteTTL - time.Second)) }, false, Waiting, ""},
		{"active không hết hạn link", activeCall, func(c *Call) bool { return c.ExpireIfDue(t0.Add(48 * time.Hour)) }, false, Active, ""},
		{"vai lạ", liveCall, func(c *Call) bool { return c.Joined("R1", "x", "X", 1, t0) }, false, Waiting, ""},
		{"webhook sau khi kết thúc", func() Call { c := activeCall(); c.End(ReasonHangup, t0); return c },
			func(c *Call) bool {
				return c.Joined("R1", RoleGuest, "G2", 9, t0) || c.End(ReasonEmpty, t0) || c.OpenRoom("R2")
			}, false, Ended, ReasonHangup},
	}
	for _, tc := range cases {
		c := tc.start()
		if got := tc.do(&c); got != tc.changed || c.Status != tc.status || c.EndReason != tc.reason {
			t.Errorf("%s: changed=%v status=%s reason=%s", tc.name, got, c.Status, c.EndReason)
		}
		if !c.Live() && (c.AgentPresent() || c.GuestPresent() || c.EndedAt == nil) {
			t.Errorf("%s: cuộc đã đóng còn hiện diện: %+v", tc.name, c)
		}
	}
}

func TestWebhookOrder(t *testing.T) {
	c := liveCall()
	c.Joined("R1", RoleAgent, "A1", 100, t0)
	if c.Joined("R1", RoleAgent, "A1", 100, t0) {
		t.Error("webhook trùng phải bị bỏ")
	}
	// Mở tab thứ hai: tab mới vào trước, webhook tab cũ rời tới sau.
	c.Joined("R1", RoleAgent, "A2", 200, t0)
	if c.Left("R1", RoleAgent, "A1", 100); !c.AgentPresent() {
		t.Error("tab cũ rời không được xóa tab mới")
	}
	if c.Joined("R1", RoleAgent, "A1", 100, t0) {
		t.Error("phiên cũ tới muộn không được thay phiên mới")
	}
	// "Rời" tới trước "vào" của cùng phiên: không được kẹt ở trạng thái có mặt.
	c.Left("R1", RoleGuest, "G1", 300)
	if c.Joined("R1", RoleGuest, "G1", 300, t0); c.GuestPresent() || c.Status != Waiting {
		t.Error("khách đã rời mà vẫn có mặt")
	}
	// Vào lại phòng mở mới.
	c.OpenRoom("R2")
	if c.AgentPresent() || c.Joined("R1", RoleGuest, "G9", 900, t0) || !c.Joined("R2", RoleGuest, "G2", 400, t0) {
		t.Errorf("mở phòng mới sai: %+v", c)
	}
}

func TestLiveKitClient(t *testing.T) {
	lk := NewLiveKit("", "key", "topsecret")
	var gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		switch strings.TrimPrefix(r.URL.Path, "/twirp/livekit.RoomService/") {
		case "CreateRoom":
			_, _ = io.WriteString(w, `{"sid":"RM_1","name":"vc_1","empty_timeout":300}`)
		case "ListRooms":
			_, _ = io.WriteString(w, `{"rooms":[{"sid":"RM_1","name":"vc_1"}]}`)
		default:
			w.WriteHeader(404)
			_, _ = io.WriteString(w, `{"code":"not_found","msg":"no room"}`)
		}
	}))
	defer srv.Close()
	lk.URL = srv.URL
	ctx := context.Background()
	if r, err := lk.CreateRoom(ctx, "vc_1"); err != nil || r.SID != "RM_1" {
		t.Fatalf("create: %+v %v", r, err)
	}
	if rs, err := lk.ListRooms(ctx); err != nil || len(rs) != 1 {
		t.Fatalf("list: %+v %v", rs, err)
	}
	if err := lk.DeleteRoom(ctx, "vc_1"); err != nil {
		t.Fatalf("xóa phòng không tồn tại phải coi là xong: %v", err)
	}
	if !strings.HasPrefix(gotAuth, "Bearer ") {
		t.Fatal("thiếu token quản trị")
	}

	raw, _ := base64.RawURLEncoding.DecodeString(strings.Split(lk.JoinToken("vc_1", RoleGuest, "Lan"), ".")[1])
	var c claims
	_ = json.Unmarshal(raw, &c)
	if c.Sub != RoleGuest || c.Video.Room != "vc_1" || !c.Video.RoomJoin || c.Video.RoomCreate || c.Video.RoomList ||
		*c.Video.CanPublishData || len(c.Video.CanPublishSources) != 2 || c.Exp-time.Now().Unix() > 600 {
		t.Fatalf("token vào phòng quá quyền: %s", raw)
	}

	body := []byte(`{"event":"participant_joined","room":{"sid":"RM_1","name":"vc_1"},"participant":{"sid":"PA_1","identity":"agent","joinedAt":"17","joinedAtMs":"17001"},"createdAt":"17"}`)
	hook := func(l *LiveKit, body []byte, exp time.Time) string {
		sum := sha256.Sum256(body)
		p, _ := json.Marshal(claims{Iss: l.Key, Exp: exp.Unix(), Sha256: base64.StdEncoding.EncodeToString(sum[:])})
		in := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256"}`)) + "." + base64.RawURLEncoding.EncodeToString(p)
		return in + "." + l.mac(in)
	}
	later := time.Now().Add(time.Minute)
	ev, err := lk.ParseWebhook(hook(lk, body, later), body)
	if err != nil || ev.joinedMs() != 17001 || ev.Participant.Identity != "agent" {
		t.Fatalf("webhook: %+v %v", ev, err)
	}
	for name, h := range map[string]string{
		"sai khóa":        hook(NewLiveKit("", "key", "other"), body, later),
		"sai body":        hook(lk, []byte("{}"), later),
		"hết hạn":         hook(lk, body, time.Now().Add(-time.Hour)),
		"token vào phòng": lk.JoinToken("vc_1", RoleGuest, "Lan"),
		"rỗng":            "",
	} {
		if _, err := lk.ParseWebhook(h, body); err == nil {
			t.Errorf("%s phải bị từ chối", name)
		}
	}
}

// fakeRooms giả LiveKit trong bộ nhớ.
type fakeRooms struct {
	*LiveKit
	rooms map[string]string
	n     int
	down  bool
}

var errDown = errors.New("down")

func (f *fakeRooms) CreateRoom(_ context.Context, name string) (Room, error) {
	if f.down {
		return Room{}, errDown
	}
	if f.rooms[name] == "" {
		f.n++
		f.rooms[name] = "R" + string(rune('0'+f.n))
	}
	return Room{SID: f.rooms[name], Name: name}, nil
}
func (f *fakeRooms) DeleteRoom(_ context.Context, name string) error {
	if f.down {
		return errDown
	}
	delete(f.rooms, name)
	return nil
}
func (f *fakeRooms) ListRooms(context.Context) ([]Room, error) {
	if f.down {
		return nil, errDown
	}
	out := []Room{}
	for name, sid := range f.rooms {
		out = append(out, Room{SID: sid, Name: name})
	}
	return out, nil
}

type rig struct {
	*Service
	lk     *fakeRooms
	now    time.Time
	paused bool
	events []Call
}

func newRig() *rig {
	r := &rig{now: t0, lk: &fakeRooms{LiveKit: NewLiveKit("", "k", "s"), rooms: map[string]string{}}}
	r.Service = &Service{Store: NewMemoryStore(), Rooms: r.lk, LinkBase: "https://x", MaxActive: 2,
		Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Now: func() time.Time { return r.now },
		OnChange: func(c Call) { r.events = append(r.events, c) },
		Pause:    func(context.Context, Call) (bool, error) { r.paused = true; return true, nil },
		Resume:   func(context.Context, Call) error { r.paused = false; return nil }}
	return r
}

func (r *rig) hook(event, id, role, sid string, ms int64) {
	ev := Event{Event: event, Room: Room{SID: r.lk.rooms[id], Name: id}}
	ev.Participant.SID, ev.Participant.Identity, ev.Participant.JoinedAtMs = sid, role, ms
	if err := r.HandleWebhook(context.Background(), ev); err != nil {
		panic(err)
	}
}

// start tạo cuộc đang active.
func (r *rig) start(t *testing.T, user string) (Call, string) {
	t.Helper()
	ctx := context.Background()
	c, link, err := r.Create(ctx, "t1", user)
	if err != nil {
		t.Fatal(err)
	}
	invite := strings.TrimPrefix(link, "https://x/v#")
	if _, err := r.JoinGuest(ctx, invite, "Lan"); err != nil {
		t.Fatal(err)
	}
	if _, err := r.JoinAgent(ctx, c, "An"); err != nil {
		t.Fatal(err)
	}
	r.hook("participant_joined", c.ID, RoleGuest, "G1", 1)
	r.hook("participant_joined", c.ID, RoleAgent, "A1", 2)
	c, _ = r.Store.Get(c.ID)
	return c, invite
}

func TestServiceFlow(t *testing.T) {
	r, ctx := newRig(), context.Background()
	c, invite := r.start(t, "u1")
	if c.Status != Active || c.GuestName != "Lan" || !r.paused || !c.AutoPaused {
		t.Fatalf("active: %+v paused=%v", c, r.paused)
	}
	if strings.Contains(c.InviteHash, invite) {
		t.Fatal("không được lưu mã mời gốc")
	}
	r.now = r.now.Add(90 * time.Second)
	c, err := r.End(ctx, c.ID)
	if err != nil || c.Duration() != 90 || c.EndReason != ReasonHangup || len(r.lk.rooms) != 0 || r.paused {
		t.Fatalf("end: %+v %v rooms=%v paused=%v", c, err, r.lk.rooms, r.paused)
	}
	n := len(r.events)
	if again, err := r.End(ctx, c.ID); err != nil || again.Duration() != 90 || len(r.events) != n {
		t.Fatal("kết thúc lần hai không được đổi gì")
	}
	if _, err := r.JoinGuest(ctx, invite, "Lan"); !errors.Is(err, ErrGone) {
		t.Fatalf("vào lại cuộc đã kết thúc: %v", err)
	}
	if _, err := r.JoinGuest(ctx, strings.Repeat("0", 64), "Lan"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("mã sai: %v", err)
	}
}

func TestServiceLimits(t *testing.T) {
	r, ctx := newRig(), context.Background()
	r.start(t, "u1")
	c2, _, _ := r.Create(ctx, "t1", "u1")
	if _, err := r.JoinAgent(ctx, c2, "An"); !errors.Is(err, ErrInOtherRoom) {
		t.Fatalf("một người hai phòng: %v", err)
	}
	r.start(t, "u2")
	c3, link, _ := r.Create(ctx, "t1", "u3")
	if _, err := r.JoinAgent(ctx, c3, "An"); !errors.Is(err, ErrBusy) {
		t.Fatalf("vượt số phòng: %v", err)
	}
	r.now = r.now.Add(InviteTTL)
	if _, err := r.JoinGuest(ctx, strings.TrimPrefix(link, "https://x/v#"), "Lan"); !errors.Is(err, ErrGone) {
		t.Fatalf("link hết hạn: %v", err)
	}
	if c, _ := r.Store.Get(c3.ID); c.Status != Expired {
		t.Fatalf("phải chuyển expired: %s", c.Status)
	}
	r.lk.down = true
	if _, _, err := r.Create(ctx, "t1", "u9"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("LiveKit tắt: %v", err)
	}
}

func TestSweep(t *testing.T) {
	ctx := context.Background()
	status := func(r *rig, id string) string { c, _ := r.Store.Get(id); return c.Status + "/" + c.EndReason }

	r := newRig()
	c, _ := r.start(t, "u1")
	r.Sweep(ctx)
	if got := status(r, c.ID); got != "active/" {
		t.Fatalf("cuộc bình thường bị đóng: %s", got)
	}
	r.now = r.now.Add(MaxDuration)
	r.Sweep(ctx)
	if got := status(r, c.ID); got != "ended/max_duration" || len(r.lk.rooms) != 0 {
		t.Fatalf("quá giờ: %s", got)
	}

	// LiveKit khởi động lại: phòng biến mất.
	r = newRig()
	c, _ = r.start(t, "u1")
	r.lk.rooms = map[string]string{}
	r.Sweep(ctx)
	if got := status(r, c.ID); got != "ended/server_lost" || r.paused {
		t.Fatalf("mất phòng: %s paused=%v", got, r.paused)
	}

	// LiveKit không phản hồi: một lần lỗi thì chờ, hai lần thì đóng; phòng sót được xóa khi có lại.
	r = newRig()
	c, _ = r.start(t, "u1")
	r.lk.down = true
	r.Sweep(ctx)
	if got := status(r, c.ID); got != "active/" {
		t.Fatalf("lỗi thoáng qua đã đóng cuộc: %s", got)
	}
	r.Sweep(ctx)
	if got := status(r, c.ID); got != "ended/server_lost" {
		t.Fatalf("mất máy chủ: %s", got)
	}
	r.lk.down = false
	r.Sweep(ctx)
	if len(r.lk.rooms) != 0 {
		t.Fatal("phòng sót chưa được xóa")
	}

	// Mở lại queue lỗi thì lần đối chiếu sau phải thử lại, dù cuộc đã kết thúc.
	r = newRig()
	c, _ = r.start(t, "u1")
	resume := r.Resume
	r.Resume = func(context.Context, Call) error { return errDown }
	_, _ = r.End(ctx, c.ID)
	r.Resume = resume
	if r.Sweep(ctx); r.paused {
		t.Fatal("nhân viên bị kẹt ở trạng thái tạm dừng")
	}
}
