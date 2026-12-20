package realtime

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

// Client đại diện một kết nối WebSocket đã xác thực thuộc về một tenant.
// Mỗi client có hàng đợi gửi riêng (send) để 1 client mạng chậm không làm nghẽn cả phòng.
type Client struct {
	TenantID  string
	UserID    string
	Role      string
	conn      *WSConn
	send      chan []byte
	closeOnce sync.Once
}

func (c *Client) closeSend() {
	c.closeOnce.Do(func() { close(c.send) })
}

func (c *Client) writePump() {
	for msg := range c.send {
		if err := c.conn.WriteText(msg); err != nil {
			_ = c.conn.Close()
			return
		}
	}
}

// Hub quản lý các phòng WebSocket chia theo tenant_id.
type Hub struct {
	mu    sync.RWMutex
	rooms map[string]map[*Client]struct{}
	calls map[string]map[string][][]byte
}

func NewHub() *Hub {
	return &Hub{
		rooms: make(map[string]map[*Client]struct{}),
		calls: make(map[string]map[string][][]byte),
	}
}

func (h *Hub) Join(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.rooms[c.TenantID] == nil {
		h.rooms[c.TenantID] = make(map[*Client]struct{})
	}
	// Replay trạng thái cuộc gọi đang sống trước các sự kiện mới, không phát lại call.ended/AI.
	frames := 0
	for _, events := range h.calls[c.TenantID] {
		frames += len(events)
	}
	if cap(c.send) < frames+64 {
		c.send = make(chan []byte, frames+64)
	}
	for _, events := range h.calls[c.TenantID] {
		for _, event := range events {
			c.send <- event
		}
	}
	h.rooms[c.TenantID][c] = struct{}{}
}

func (h *Hub) Leave(c *Client) {
	h.mu.Lock()
	if room := h.rooms[c.TenantID]; room != nil {
		delete(room, c)
		if len(room) == 0 {
			delete(h.rooms, c.TenantID)
		}
	}
	c.closeSend()
	h.mu.Unlock()
}

func (h *Hub) RoomSize(tenantID string) int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.rooms[tenantID])
}

// Broadcast đẩy bản tin không chặn (non-blocking) tới tất cả client trong phòng tenantID.
// Client nào bị đầy hàng đợi (mạng quá chậm) sẽ bị ngắt để bảo vệ các client khác.
func (h *Hub) Broadcast(tenantID string, msg []byte) {
	h.mu.Lock()
	h.rememberCall(tenantID, msg)
	var slow []*Client
	for c := range h.rooms[tenantID] {
		select {
		case c.send <- msg:
		default:
			slow = append(slow, c)
		}
	}
	h.mu.Unlock()
	for _, c := range slow {
		h.Leave(c)
		_ = c.conn.Close()
	}
}

// Gọi khi đang giữ mutex. Chỉ giữ sự kiện dựng trạng thái, theo đúng tenant/phòng.
func (h *Hub) rememberCall(tenantID string, raw []byte) {
	var event struct {
		Type    string `json:"type"`
		Payload struct {
			LinkedID string `json:"linked_id"`
		} `json:"payload"`
	}
	if json.Unmarshal(raw, &event) != nil || event.Payload.LinkedID == "" {
		return
	}
	linked := event.Payload.LinkedID
	switch event.Type {
	case "call.ringing":
		if h.calls[tenantID] == nil {
			h.calls[tenantID] = map[string][][]byte{}
		}
		h.calls[tenantID][linked] = [][]byte{append([]byte(nil), raw...)}
	case "call.answered":
		if state := h.calls[tenantID][linked]; len(state) > 0 {
			h.calls[tenantID][linked] = append(state[:1], append([]byte(nil), raw...))
		}
	case "call.ended":
		delete(h.calls[tenantID], linked)
		if len(h.calls[tenantID]) == 0 {
			delete(h.calls, tenantID)
		}
	}
}

// ServeWS xác thực JWT (header Bearer hoặc query ?token=), nâng cấp WebSocket,
// đưa vào phòng theo tenant và xử lý ping/pong.
func (h *Hub) ServeWS(tokens *auth.TokenManager) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		rawTok := r.URL.Query().Get("token")
		if rawTok == "" {
			if hdr := r.Header.Get("Authorization"); strings.HasPrefix(hdr, "Bearer ") {
				rawTok = strings.TrimPrefix(hdr, "Bearer ")
			}
		}
		claims, err := tokens.Verify(rawTok)
		if err != nil {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		ws, err := Upgrade(w, r)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}

		client := &Client{
			TenantID: claims.TenantID,
			UserID:   claims.Sub,
			Role:     claims.Role,
			conn:     ws,
			send:     make(chan []byte, 64),
		}
		h.Join(client)
		go client.writePump()
		defer func() {
			h.Leave(client)
			_ = ws.Close()
		}()

		for {
			op, payload, err := ws.ReadFrame()
			if err != nil {
				return
			}
			switch op {
			case opPing:
				if err := ws.WritePong(payload); err != nil {
					return
				}
			case opClose:
				return
			case opText:
				var envelope struct {
					Type string `json:"type"`
				}
				if json.Unmarshal(payload, &envelope) == nil && envelope.Type == "ping" {
					h.mu.RLock()
					if _, joined := h.rooms[client.TenantID][client]; joined {
						select {
						case client.send <- []byte(`{"type":"pong"}`):
						default:
						}
					}
					h.mu.RUnlock()
				}
			}
		}
	}
}
