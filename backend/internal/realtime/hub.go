package realtime

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

// Client đại diện một kết nối WebSocket đã xác thực thuộc về một tenant.
type Client struct {
	TenantID string
	UserID   string
	Role     string
	conn     *WSConn
}

// Hub quản lý các phòng WebSocket chia theo tenant_id.
type Hub struct {
	mu    sync.RWMutex
	rooms map[string]map[*Client]struct{}
}

func NewHub() *Hub {
	return &Hub{
		rooms: make(map[string]map[*Client]struct{}),
	}
}

func (h *Hub) Join(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.rooms[c.TenantID] == nil {
		h.rooms[c.TenantID] = make(map[*Client]struct{})
	}
	h.rooms[c.TenantID][c] = struct{}{}
}

func (h *Hub) Leave(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if room := h.rooms[c.TenantID]; room != nil {
		delete(room, c)
		if len(room) == 0 {
			delete(h.rooms, c.TenantID)
		}
	}
}

func (h *Hub) RoomSize(tenantID string) int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.rooms[tenantID])
}

// Broadcast gửi bản tin tới toàn bộ client trong đúng phòng của tenantID.
func (h *Hub) Broadcast(tenantID string, msg []byte) {
	h.mu.RLock()
	clients := make([]*Client, 0, len(h.rooms[tenantID]))
	for c := range h.rooms[tenantID] {
		clients = append(clients, c)
	}
	h.mu.RUnlock()

	for _, c := range clients {
		if err := c.conn.WriteText(msg); err != nil {
			h.Leave(c)
			_ = c.conn.Close()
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
		}
		h.Join(client)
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
				// Hỗ trợ cả ping/pong mức ứng dụng bằng JSON {"type":"ping"}
				var envelope struct {
					Type string `json:"type"`
				}
				if json.Unmarshal(payload, &envelope) == nil && envelope.Type == "ping" {
					_ = ws.WriteText([]byte(`{"type":"pong"}`))
				}
			}
		}
	}
}
