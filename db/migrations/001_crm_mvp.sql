-- Version 001: safe additive migration for an existing Northstar CRM database.
-- The FastAPI app also runs equivalent idempotent DDL at startup.
CREATE TABLE IF NOT EXISTS companies (
  id BIGSERIAL PRIMARY KEY, name VARCHAR(180) NOT NULL, website VARCHAR(255),
  industry VARCHAR(120), email VARCHAR(255), phone VARCHAR(50), notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), deleted_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS contacts (
  id BIGSERIAL PRIMARY KEY, full_name VARCHAR(160) NOT NULL, email VARCHAR(255), phone VARCHAR(50),
  job_title VARCHAR(120), company_id BIGINT REFERENCES companies(id) ON DELETE SET NULL, notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), deleted_at TIMESTAMPTZ
);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS company_id BIGINT REFERENCES companies(id) ON DELETE SET NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(80);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source_event_id VARCHAR(120);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS uq_leads_source_event_id ON leads(source_event_id) WHERE source_event_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS tasks (
  id BIGSERIAL PRIMARY KEY, title VARCHAR(200) NOT NULL, description TEXT,
  lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL, due_at TIMESTAMPTZ,
  priority VARCHAR(20) NOT NULL DEFAULT 'medium', status VARCHAR(30) NOT NULL DEFAULT 'pending',
  assigned_to VARCHAR(160), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), deleted_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY, entity_type VARCHAR(50) NOT NULL, entity_id BIGINT NOT NULL,
  action VARCHAR(50) NOT NULL, actor VARCHAR(160) NOT NULL DEFAULT 'api',
  details JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS outbox_events (
  id BIGSERIAL PRIMARY KEY, event_id VARCHAR(120) NOT NULL UNIQUE, event_type VARCHAR(80) NOT NULL,
  payload JSONB NOT NULL, status VARCHAR(30) NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), published_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events(status, created_at);


-- Version 002: operational CRM modules and Telegram intake metadata.
CREATE TABLE IF NOT EXISTS campaigns (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  channel VARCHAR(20) NOT NULL DEFAULT 'email',
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  description TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS review_decision VARCHAR(20) NOT NULL DEFAULT 'pending';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS requires_review BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE tasks SET requires_review=TRUE WHERE review_decision='pending' AND title ILIKE 'Human review required%';
