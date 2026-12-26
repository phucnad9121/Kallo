-- Kallo AI: kết quả phân tích, hàng đợi việc, hồ sơ phân tích, hạn mức và chi phí. Mọi bảng có tenant_id.

CREATE TABLE IF NOT EXISTS ai_analyses (
    id              TEXT PRIMARY KEY,
    tenant_id       TEXT NOT NULL REFERENCES tenants(id),
    source          TEXT NOT NULL,                 -- call | upload | transcript
    call_id         TEXT REFERENCES call_logs(id) ON DELETE CASCADE,
    external_ref    TEXT NOT NULL DEFAULT '',
    agent_id        TEXT NOT NULL DEFAULT '',
    profile_id      TEXT NOT NULL DEFAULT '',
    profile_version INT  NOT NULL DEFAULT 0,
    status          TEXT NOT NULL,                 -- pending | processing | done | failed
    step            TEXT NOT NULL DEFAULT '',
    error_code      TEXT NOT NULL DEFAULT '',
    error           TEXT NOT NULL DEFAULT '',
    meta            JSONB NOT NULL DEFAULT '{}',   -- chiều gọi, số và tên đã biết, ngôn ngữ
    audio           JSONB NOT NULL DEFAULT '{}',   -- đường dẫn file trên máy chủ
    duration_sec    DOUBLE PRECISION NOT NULL DEFAULT 0,
    redacted        BOOLEAN NOT NULL DEFAULT TRUE,
    segments        JSONB,                         -- bản chữ đã che
    findings        JSONB,                         -- kết luận của AI đã kiểm chứng
    review          JSONB,                         -- phần người dùng sửa, tách khỏi bản gốc
    occurred_at     TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS ai_analyses_call_idx ON ai_analyses (tenant_id, call_id) WHERE call_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ai_analyses_time_idx ON ai_analyses (tenant_id, occurred_at DESC);

-- Kết quả chép lời từng phần, để tắt giữa chừng không phải trả tiền lại. Xóa ngay khi có bản chữ đã che.
CREATE TABLE IF NOT EXISTS ai_transcript_parts (
    analysis_id TEXT NOT NULL REFERENCES ai_analyses(id) ON DELETE CASCADE,
    tenant_id   TEXT NOT NULL REFERENCES tenants(id),
    part_key    TEXT NOT NULL,
    utterances  JSONB NOT NULL,
    PRIMARY KEY (analysis_id, part_key)
);

-- Số cá nhân thật đứng sau nhãn [PHONE_1], tách khỏi bản chữ; chỉ vai trò được cấp mới đọc qua API.
CREATE TABLE IF NOT EXISTS ai_personal_values (
    analysis_id TEXT NOT NULL REFERENCES ai_analyses(id) ON DELETE CASCADE,
    tenant_id   TEXT NOT NULL REFERENCES tenants(id),
    position    INT  NOT NULL,
    token       TEXT NOT NULL,
    kind        TEXT NOT NULL,
    value       TEXT NOT NULL,
    PRIMARY KEY (analysis_id, token)
);

CREATE TABLE IF NOT EXISTS ai_jobs (
    id           BIGSERIAL PRIMARY KEY,
    tenant_id    TEXT NOT NULL REFERENCES tenants(id),
    analysis_id  TEXT NOT NULL REFERENCES ai_analyses(id) ON DELETE CASCADE,
    from_step    TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'queued',   -- queued | running | done | failed
    attempts     INT  NOT NULL DEFAULT 0,
    run_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_by    TEXT NOT NULL DEFAULT '',
    locked_until TIMESTAMPTZ,
    last_error   TEXT NOT NULL DEFAULT '',
    notified     BOOLEAN NOT NULL DEFAULT FALSE,   -- backend đã phát call.ai_done
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ai_jobs_due_idx ON ai_jobs (run_at) WHERE status IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS ai_jobs_notify_idx ON ai_jobs (id) WHERE status IN ('done', 'failed') AND NOT notified;
CREATE UNIQUE INDEX IF NOT EXISTS ai_jobs_active_idx ON ai_jobs (analysis_id) WHERE status IN ('queued', 'running');

-- Mỗi lần lưu hồ sơ là một phiên bản mới; kết quả cũ vẫn tra được phiên bản đã dùng.
CREATE TABLE IF NOT EXISTS ai_profiles (
    tenant_id  TEXT NOT NULL REFERENCES tenants(id),
    id         TEXT NOT NULL,
    version    INT  NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    body       JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, id, version)
);

CREATE TABLE IF NOT EXISTS ai_settings (
    tenant_id          TEXT PRIMARY KEY REFERENCES tenants(id),
    monthly_budget_usd DOUBLE PRECISION NOT NULL DEFAULT 0, -- 0 = không giới hạn
    retention_days     INT NOT NULL DEFAULT 0,              -- 0 = giữ mãi
    min_duration_sec   INT NOT NULL DEFAULT 5,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Không khóa ngoại tới ai_analyses: xóa một phân tích không được làm giảm chi phí đã tính trong tháng.
CREATE TABLE IF NOT EXISTS ai_usage (
    id            BIGSERIAL PRIMARY KEY,
    tenant_id     TEXT NOT NULL REFERENCES tenants(id),
    analysis_id   TEXT NOT NULL,
    step          TEXT NOT NULL,
    model         TEXT NOT NULL,
    audio_seconds DOUBLE PRECISION NOT NULL DEFAULT 0,
    tokens_in     INT NOT NULL DEFAULT 0,
    tokens_out    INT NOT NULL DEFAULT 0,
    cost_usd      DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ai_usage_month_idx ON ai_usage (tenant_id, created_at);

-- Đưa kết quả cũ sang định dạng mới (bản cũ không có mốc giây từng câu nên giữ nguyên bản chữ thành một câu).
-- Bảng cũ được giữ để quay lui; xóa phân tích thì xóa cả dòng ở đó, nên câu lệnh này không làm sống lại dữ liệu.
INSERT INTO ai_analyses (id, tenant_id, source, call_id, agent_id, profile_id, profile_version, status, meta, duration_sec, segments, findings, occurred_at, created_at, completed_at)
SELECT 'ana_' || i.call_id, i.tenant_id, 'call', i.call_id, COALESCE(c.agent_id, ''), 'default', 0, 'done',
       jsonb_build_object('direction', c.direction), c.duration,
       CASE WHEN COALESCE(i.transcript, '') = '' THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object(
           'id', 's1', 'start', 0, 'end', c.duration, 'speaker', 'unknown', 'channel', 'mixed', 'text', i.transcript, 'low_confidence', false)) END,
       jsonb_build_object('summary', CASE WHEN COALESCE(i.summary, '') = '' THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('text', i.summary, 'evidence', '[]'::jsonb)) END,
           'sentiment', COALESCE(i.sentiment, ''), 'topics', '[]'::jsonb, 'action_items', '[]'::jsonb, 'entities', '[]'::jsonb,
           'fields', '{}'::jsonb, 'scorecard', '[]'::jsonb, 'alerts', '[]'::jsonb, 'score', to_jsonb(i.agent_score)),
       c.ended_at, i.updated_at, i.updated_at
FROM call_ai_insights i JOIN call_logs c ON c.id = i.call_id
WHERE i.status = 'done'
ON CONFLICT DO NOTHING;
