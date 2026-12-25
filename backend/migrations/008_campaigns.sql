-- Chiến dịch gọi ra: danh sách khách, phân cho nhân viên, kết quả từng số và lịch hẹn gọi lại.
CREATE TABLE IF NOT EXISTS campaigns (
    id            TEXT PRIMARY KEY,
    tenant_id     TEXT NOT NULL REFERENCES tenants(id),
    name          TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'paused',   -- paused | running | completed
    agents        JSONB NOT NULL DEFAULT '[]',      -- số máy nhánh nhận cuộc gọi
    weekdays      JSONB NOT NULL DEFAULT '[1,2,3,4,5]', -- 0 = Chủ nhật ... 6 = Thứ bảy
    start_time    TEXT NOT NULL DEFAULT '08:00',    -- giờ Việt Nam
    end_time      TEXT NOT NULL DEFAULT '17:00',
    max_attempts  INT NOT NULL DEFAULT 3,
    retry_minutes INT NOT NULL DEFAULT 60,
    wrap_up       INT NOT NULL DEFAULT 15,          -- giây nghỉ của nhân viên giữa hai cuộc
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_campaigns_tenant ON campaigns (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_contacts (
    id            TEXT PRIMARY KEY,
    seq           BIGSERIAL,                        -- giữ thứ tự nhập
    tenant_id     TEXT NOT NULL REFERENCES tenants(id),
    campaign_id   TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    phone         TEXT NOT NULL,
    name          TEXT NOT NULL DEFAULT '',
    note          TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'pending',  -- pending | ringing | dialing | answered | callback | unreachable | blocked
    attempts      INT NOT NULL DEFAULT 0,           -- lần gọi trong lượt hiện tại (đặt lại khi hẹn gọi lại)
    dials         INT NOT NULL DEFAULT 0,           -- tổng số lần đã quay tới khách
    next_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prefer_agent  TEXT NOT NULL DEFAULT '',         -- nhân viên đã hẹn khách
    agent         TEXT NOT NULL DEFAULT '',
    linked_id     TEXT NOT NULL DEFAULT '',         -- khớp call_logs.linked_id của lần gọi gần nhất
    last_result   TEXT NOT NULL DEFAULT '',
    last_dial_at  TIMESTAMPTZ,
    connected_at  TIMESTAMPTZ,
    billsec       INT NOT NULL DEFAULT 0,
    outcome       TEXT NOT NULL DEFAULT '',
    outcome_note  TEXT NOT NULL DEFAULT '',
    UNIQUE (campaign_id, phone)
);
CREATE INDEX IF NOT EXISTS idx_campaign_contacts_next ON campaign_contacts (campaign_id, status, next_at);
CREATE INDEX IF NOT EXISTS idx_campaign_contacts_linked ON campaign_contacts (linked_id) WHERE linked_id <> '';
CREATE INDEX IF NOT EXISTS idx_campaign_contacts_dnc ON campaign_contacts (tenant_id, phone) WHERE outcome = 'dnc';
CREATE INDEX IF NOT EXISTS idx_campaign_contacts_agent ON campaign_contacts (tenant_id, agent, last_dial_at DESC);
