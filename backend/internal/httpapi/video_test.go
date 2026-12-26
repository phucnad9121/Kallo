package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/video"
)

type stubRooms struct{ *video.LiveKit }

func (stubRooms) CreateRoom(_ context.Context, n string) (video.Room, error) {
	return video.Room{SID: "R1", Name: n}, nil
}
func (stubRooms) DeleteRoom(context.Context, string) error        { return nil }
func (stubRooms) ListRooms(context.Context) ([]video.Room, error) { return nil, nil }
func (stubRooms) ParseWebhook(h string, _ []byte) (video.Event, error) {
	if h != "ok" {
		return video.Event{}, errors.New("bad")
	}
	return video.Event{Event: "room_finished", Room: video.Room{Name: "lạ"}}, nil
}

type stubPauser struct{ paused map[string]bool }

func (p *stubPauser) QueuePause(_ context.Context, ext string, paused bool, _ string) error {
	p.paused[ext] = paused
	return nil
}

func TestVideoAPI(t *testing.T) {
	store := repository.NewMemoryStore()
	store.SetAgentExtension("t1", "u1", "101")
	tm := auth.NewTokenManager("test-secret")
	svc := &video.Service{Store: video.NewMemoryStore(), Rooms: stubRooms{video.NewLiveKit("", "k", "s")},
		PublicURL: "wss://x", LinkBase: "https://x", MaxActive: 5, Logger: slog.Default(), Now: time.Now}
	pauser := &stubPauser{paused: map[string]bool{}}
	srv := NewServer(nil, WithStore(store), WithTokenManager(tm), WithQueuePauser(pauser), WithVideo(svc))
	do := func(srv *Server, tenant, user, role, method, path, body string, out any) int {
		t.Helper()
		req := httptest.NewRequest(method, "/api/v1/video"+path, strings.NewReader(body))
		if role != "" {
			tok, _ := tm.Sign(auth.Claims{Sub: user, TenantID: tenant, Role: role}, time.Hour)
			req.Header.Set("Authorization", "Bearer "+tok)
		}
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, req)
		if out != nil {
			if err := json.Unmarshal(w.Body.Bytes(), out); err != nil {
				t.Fatalf("%s %s: %v %s", method, path, err, w.Body)
			}
		}
		return w.Code
	}
	want := func(what string, got, code int) {
		t.Helper()
		if got != code {
			t.Errorf("%s: code=%d want %d", what, got, code)
		}
	}

	var made struct {
		Call struct {
			ID, Status string
		}
		InviteURL string `json:"invite_url"`
	}
	want("chưa đăng nhập", do(srv, "", "", "", "POST", "/calls", "", nil), http.StatusUnauthorized)
	want("tạo", do(srv, "t1", "u1", "agent", "POST", "/calls", "", &made), http.StatusCreated)
	invite, ok := strings.CutPrefix(made.InviteURL, "https://x/v#")
	if !ok || made.Call.Status != "waiting" {
		t.Fatalf("made=%+v", made)
	}
	one := "/calls/" + made.Call.ID
	want("agent khác", do(srv, "t1", "u2", "agent", "GET", one, "", nil), http.StatusNotFound)
	want("agent khác kết thúc", do(srv, "t1", "u2", "agent", "POST", one+"/end", "", nil), http.StatusNotFound)
	want("tenant khác", do(srv, "t2", "adm", "admin", "GET", one, "", nil), http.StatusNotFound)
	want("quản lý xem", do(srv, "t1", "sup", "supervisor", "GET", one, "", nil), http.StatusOK)
	want("quản lý không vào phòng", do(srv, "t1", "sup", "supervisor", "POST", one+"/join", "", nil), http.StatusForbidden)
	var join video.Join
	want("người tạo vào", do(srv, "t1", "u1", "agent", "POST", one+"/join", "", &join), http.StatusOK)
	if join.URL != "wss://x" || join.Token == "" {
		t.Errorf("join=%+v", join)
	}
	guest := func(invite, name string) int {
		b, _ := json.Marshal(map[string]string{"invite": invite, "name": name})
		return do(srv, "", "", "", "POST", "/guest/join", string(b), nil)
	}
	want("khách vào", guest(invite, " Lan "), http.StatusOK)
	want("thiếu tên", guest(invite, "  "), http.StatusBadRequest)
	want("mã sai định dạng", guest("abc", "Lan"), http.StatusBadRequest)
	want("mã không tồn tại", guest(strings.Repeat("0", 64), "Lan"), http.StatusNotFound)
	want("webhook giả", do(srv, "", "", "", "POST", "/webhook", "{}", nil), http.StatusUnauthorized)

	var list struct {
		Total int
		Items []struct {
			GuestName string `json:"guest_name"`
		}
	}
	want("danh sách", do(srv, "t1", "u1", "agent", "GET", "/calls", "", &list), http.StatusOK)
	if list.Total != 1 || list.Items[0].GuestName != "Lan" {
		t.Errorf("list=%+v", list)
	}
	want("danh sách agent khác", do(srv, "t1", "u2", "agent", "GET", "/calls", "", &list), http.StatusOK)
	if list.Total != 0 {
		t.Errorf("agent khác thấy %d cuộc", list.Total)
	}

	// Tạm dừng queue khi ở trong phòng; người đã tự nghỉ thì giữ nguyên.
	ctx, call := context.Background(), video.Call{TenantID: "t1", CreatedBy: "u1"}
	var ep string
	if done, err := srv.pauseForVideo(ctx, call); !done || err != nil || len(pauser.paused) != 1 {
		t.Fatalf("pause: %v %v %v", done, err, pauser.paused)
	}
	for ep = range pauser.paused {
	}
	if err := srv.resumeAfterVideo(ctx, call); err != nil || pauser.paused[ep] {
		t.Error("chưa mở lại queue")
	}
	srv.breaks.Store("t1/101", true)
	pauser.paused[ep] = true
	if done, _ := srv.pauseForVideo(ctx, call); done {
		t.Error("đã tự nghỉ thì không tính là hệ thống tạm dừng")
	}
	if _ = srv.resumeAfterVideo(ctx, call); !pauser.paused[ep] {
		t.Error("không được mở lại cho người tự nghỉ")
	}

	want("quản lý kết thúc", do(srv, "t1", "sup", "supervisor", "POST", one+"/end", "", nil), http.StatusOK)
	want("khách vào cuộc đã kết thúc", guest(invite, "Lan"), http.StatusGone)
	want("nhân viên vào cuộc đã kết thúc", do(srv, "t1", "u1", "agent", "POST", one+"/join", "", nil), http.StatusGone)
	last := 0
	for i := 0; i < 31; i++ {
		last = guest("abc", "Lan")
	}
	want("quá nhiều lần thử", last, http.StatusTooManyRequests)
	want("chưa cấu hình", do(NewServer(nil, WithTokenManager(tm)), "t1", "u1", "agent", "POST", "/calls", "", nil), http.StatusServiceUnavailable)
}

func TestClientIP(t *testing.T) {
	for _, tc := range [][3]string{
		{"172.18.0.5:1", "203.0.113.7", "203.0.113.7"},
		{"203.0.113.9:1", "1.2.3.4", "203.0.113.9"}, // người dùng ngoài tự gửi header
		{"172.18.0.5:1", "", "172.18.0.5"},
	} {
		r := httptest.NewRequest("GET", "/", nil)
		r.RemoteAddr = tc[0]
		r.Header.Set("X-Forwarded-For", tc[1])
		if got := clientIP(r); got != tc[2] {
			t.Errorf("%v: %s", tc, got)
		}
	}
}
