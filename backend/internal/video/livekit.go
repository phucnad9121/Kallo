package video

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// LiveKit gọi API máy chủ LiveKit và ký/kiểm token HS256. Tự viết thay cho server-sdk-go vì thư viện
// đó yêu cầu Go 1.26 trong khi chỉ cần ba hàm quản lý phòng.
type LiveKit struct {
	URL    string // địa chỉ nội bộ, http://livekit:7880
	Key    string
	Secret string
	HTTP   *http.Client
	Now    func() time.Time
}

func NewLiveKit(url, key, secret string) *LiveKit {
	return &LiveKit{URL: strings.TrimRight(url, "/"), Key: key, Secret: secret,
		HTTP: &http.Client{Timeout: 4 * time.Second}, Now: time.Now}
}

type grant struct {
	Room              string   `json:"room,omitempty"`
	RoomJoin          bool     `json:"roomJoin,omitempty"`
	RoomCreate        bool     `json:"roomCreate,omitempty"`
	RoomList          bool     `json:"roomList,omitempty"`
	CanPublish        *bool    `json:"canPublish,omitempty"`
	CanSubscribe      *bool    `json:"canSubscribe,omitempty"`
	CanPublishData    *bool    `json:"canPublishData,omitempty"`
	CanPublishSources []string `json:"canPublishSources,omitempty"`
}

type claims struct {
	Iss    string `json:"iss"`
	Sub    string `json:"sub,omitempty"`
	Name   string `json:"name,omitempty"`
	Nbf    int64  `json:"nbf,omitempty"`
	Exp    int64  `json:"exp"`
	Video  *grant `json:"video,omitempty"`
	Sha256 string `json:"sha256,omitempty"`
}

func (l *LiveKit) mac(input string) string {
	m := hmac.New(sha256.New, []byte(l.Secret))
	m.Write([]byte(input))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

func (l *LiveKit) sign(sub, name string, g grant, ttl time.Duration) string {
	now := l.Now()
	body, _ := json.Marshal(claims{Iss: l.Key, Sub: sub, Name: name, Video: &g,
		Nbf: now.Add(-10 * time.Second).Unix(), Exp: now.Add(ttl).Unix()})
	input := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`)) + "." + base64.RawURLEncoding.EncodeToString(body)
	return input + "." + l.mac(input)
}

// JoinToken chỉ cho vào đúng một phòng và chỉ phát camera, micro. LiveKit tự gia hạn khi đang ở trong phòng.
func (l *LiveKit) JoinToken(room, role, name string) string {
	yes, no := true, false
	return l.sign(role, name, grant{Room: room, RoomJoin: true, CanPublish: &yes, CanSubscribe: &yes,
		CanPublishData: &no, CanPublishSources: []string{"camera", "microphone"}}, 10*time.Minute)
}

// Room là phần thông tin phòng cần dùng.
type Room struct {
	SID  string `json:"sid"`
	Name string `json:"name"`
}

type apiError struct {
	Status int
	Code   string `json:"code"`
	Msg    string `json:"msg"`
}

func (e *apiError) Error() string { return fmt.Sprintf("livekit %d %s: %s", e.Status, e.Code, e.Msg) }

func (l *LiveKit) call(ctx context.Context, method string, in, out any) error {
	body, _ := json.Marshal(in)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, l.URL+"/twirp/livekit.RoomService/"+method, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+l.sign("kallo-backend", "", grant{RoomCreate: true, RoomList: true}, time.Minute))
	res, err := l.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil {
		return err
	}
	if res.StatusCode != http.StatusOK {
		e := &apiError{Status: res.StatusCode}
		_ = json.Unmarshal(raw, e)
		return e
	}
	return json.Unmarshal(raw, out)
}

// CreateRoom tạo phòng; phòng đã có thì LiveKit trả lại phòng đó.
func (l *LiveKit) CreateRoom(ctx context.Context, name string) (Room, error) {
	var r Room
	err := l.call(ctx, "CreateRoom", map[string]any{"name": name, "max_participants": 2, "empty_timeout": 300, "departure_timeout": 60}, &r)
	if err == nil && r.SID == "" {
		err = errors.New("livekit returned room without sid")
	}
	return r, err
}

// DeleteRoom ngắt mọi người và xóa phòng; phòng không còn thì coi như xong.
func (l *LiveKit) DeleteRoom(ctx context.Context, name string) error {
	err := l.call(ctx, "DeleteRoom", map[string]string{"room": name}, &struct{}{})
	var e *apiError
	if errors.As(err, &e) && e.Code == "not_found" {
		return nil
	}
	return err
}

func (l *LiveKit) ListRooms(ctx context.Context) ([]Room, error) {
	var out struct {
		Rooms []Room `json:"rooms"`
	}
	return out.Rooms, l.call(ctx, "ListRooms", struct{}{}, &out)
}

// Event là webhook của LiveKit (protojson: tên camelCase, số int64 dạng chuỗi).
type Event struct {
	Event       string `json:"event"`
	Room        Room   `json:"room"`
	Participant struct {
		SID        string `json:"sid"`
		Identity   string `json:"identity"`
		JoinedAt   int64  `json:"joinedAt,string"`
		JoinedAtMs int64  `json:"joinedAtMs,string"`
	} `json:"participant"`
}

func (e Event) joinedMs() int64 {
	if e.Participant.JoinedAtMs > 0 {
		return e.Participant.JoinedAtMs
	}
	return e.Participant.JoinedAt * 1000
}

var errSignature = errors.New("invalid livekit webhook signature")

// ParseWebhook kiểm JWT trong Authorization và mã băm của body trước khi đọc nội dung.
func (l *LiveKit) ParseWebhook(authHeader string, body []byte) (Event, error) {
	var ev Event
	parts := strings.Split(strings.TrimPrefix(authHeader, "Bearer "), ".")
	if len(parts) != 3 || !hmac.Equal([]byte(parts[2]), []byte(l.mac(parts[0]+"."+parts[1]))) {
		return ev, errSignature
	}
	var c claims
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil || json.Unmarshal(raw, &c) != nil {
		return ev, errSignature
	}
	now, sum := l.Now().Unix(), sha256.Sum256(body)
	if c.Iss != l.Key || now > c.Exp+60 || now < c.Nbf-60 ||
		subtle.ConstantTimeCompare([]byte(c.Sha256), []byte(base64.StdEncoding.EncodeToString(sum[:]))) != 1 {
		return ev, errSignature
	}
	return ev, json.Unmarshal(body, &ev)
}
