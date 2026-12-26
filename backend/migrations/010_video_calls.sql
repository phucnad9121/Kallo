-- Gọi video 1-1 qua LiveKit. Tách khỏi call_logs vì bảng đó gắn với linked_id của Asterisk.
CREATE TABLE IF NOT EXISTS video_calls (
    id                TEXT PRIMARY KEY,            -- cũng là tên phòng LiveKit
    tenant_id         TEXT NOT NULL REFERENCES tenants(id),
    created_by        TEXT NOT NULL,               -- users.id; giữ lịch sử khi tài khoản bị xóa
    guest_name        TEXT NOT NULL DEFAULT '',
    status            TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'ended', 'expired')),
    end_reason        TEXT NOT NULL DEFAULT '',
    invite_hash       TEXT NOT NULL UNIQUE,        -- SHA-256 của mã mời, không lưu mã gốc
    invite_expires_at TIMESTAMPTZ NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL,
    started_at        TIMESTAMPTZ,                 -- lần đầu có đủ hai bên
    ended_at          TIMESTAMPTZ,
    room_sid          TEXT NOT NULL DEFAULT '',    -- lần mở phòng hiện tại, để bỏ webhook của lần cũ
    peers             JSONB NOT NULL DEFAULT '{}', -- phiên đang ở trong phòng của từng bên
    auto_paused       BOOLEAN NOT NULL DEFAULT FALSE -- hệ thống đã tạm dừng queue vì cuộc này
);
CREATE INDEX IF NOT EXISTS idx_video_calls_tenant ON video_calls (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_calls_live ON video_calls (status) WHERE status IN ('waiting', 'active') OR auto_paused;
