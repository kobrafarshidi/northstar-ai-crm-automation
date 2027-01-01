"""Idempotent schema bootstrap/migrations for Northstar CRM."""
from sqlalchemy import text

SCHEMA_STATEMENTS = [
    """CREATE TABLE IF NOT EXISTS leads (
        id BIGSERIAL PRIMARY KEY,
        full_name VARCHAR(160) NOT NULL,
        email VARCHAR(255), phone VARCHAR(50), company VARCHAR(180),
        source VARCHAR(40) NOT NULL DEFAULT 'manual', message TEXT,
        customer_need TEXT, budget NUMERIC, purchase_timeline VARCHAR(120),
        status VARCHAR(40) NOT NULL DEFAULT 'new', priority VARCHAR(20) NOT NULL DEFAULT 'unscored',
        lead_score INTEGER CHECK (lead_score BETWEEN 0 AND 100), ai_summary TEXT,
        recommended_action TEXT, assigned_to VARCHAR(160),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )""",
    """CREATE TABLE IF NOT EXISTS companies (
        id BIGSERIAL PRIMARY KEY, name VARCHAR(180) NOT NULL, website VARCHAR(255),
        industry VARCHAR(120), email VARCHAR(255), phone VARCHAR(50), notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
    )""",
    """CREATE TABLE IF NOT EXISTS contacts (
        id BIGSERIAL PRIMARY KEY, full_name VARCHAR(160) NOT NULL, email VARCHAR(255),
        phone VARCHAR(50), job_title VARCHAR(120), company_id BIGINT REFERENCES companies(id) ON DELETE SET NULL,
        notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
    )""",
    "ALTER TABLE leads ADD COLUMN IF NOT EXISTS company_id BIGINT REFERENCES companies(id) ON DELETE SET NULL",
    "ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL",
    "ALTER TABLE leads ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(80)",
    "ALTER TABLE leads ADD COLUMN IF NOT EXISTS source_event_id VARCHAR(120)",
    "ALTER TABLE leads ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ",
    "ALTER TABLE leads ALTER COLUMN budget TYPE NUMERIC USING budget::NUMERIC",
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_leads_source_event_id ON leads(source_event_id) WHERE source_event_id IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status)",
    "CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email)",
    "CREATE INDEX IF NOT EXISTS idx_leads_company_id ON leads(company_id)",
    """CREATE TABLE IF NOT EXISTS activities (
        id BIGSERIAL PRIMARY KEY, lead_id BIGINT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        activity_type VARCHAR(50) NOT NULL, description TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )""",
    "CREATE INDEX IF NOT EXISTS idx_activities_lead_id ON activities(lead_id)",
    """CREATE TABLE IF NOT EXISTS tasks (
        id BIGSERIAL PRIMARY KEY, title VARCHAR(200) NOT NULL, description TEXT,
        lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
        due_at TIMESTAMPTZ, priority VARCHAR(20) NOT NULL DEFAULT 'medium',
        status VARCHAR(30) NOT NULL DEFAULT 'pending', assigned_to VARCHAR(160),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        review_decision VARCHAR(20) NOT NULL DEFAULT 'pending',
        reviewed_at TIMESTAMPTZ,
        reviewed_by VARCHAR(160),
        decision_note TEXT,
        review_channel VARCHAR(20),
        review_recipient VARCHAR(255),
        review_message TEXT,
        review_event_id VARCHAR(120),
        delivery_status VARCHAR(30) NOT NULL DEFAULT 'not_requested',
        delivery_error TEXT,
        requires_review BOOLEAN NOT NULL DEFAULT FALSE
    )""",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS requires_review BOOLEAN NOT NULL DEFAULT FALSE",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS review_decision VARCHAR(20) NOT NULL DEFAULT 'pending'",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reviewed_by VARCHAR(160)",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS decision_note TEXT",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS review_channel VARCHAR(20)",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS review_recipient VARCHAR(255)",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS review_message TEXT",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS review_event_id VARCHAR(120)",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(30) NOT NULL DEFAULT 'not_requested'",
    "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS delivery_error TEXT",
    "UPDATE tasks SET requires_review=TRUE WHERE review_decision='pending' AND title ILIKE 'Human review required%'",
    "CREATE INDEX IF NOT EXISTS idx_tasks_due_at ON tasks(due_at)",
    "CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)",
    """CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGSERIAL PRIMARY KEY, entity_type VARCHAR(50) NOT NULL, entity_id BIGINT NOT NULL,
        action VARCHAR(50) NOT NULL, actor VARCHAR(160) NOT NULL DEFAULT 'api',
        details JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )""",
    "CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id, created_at DESC)",
    """CREATE TABLE IF NOT EXISTS webhook_events (
        id BIGSERIAL PRIMARY KEY, event_id VARCHAR(120) NOT NULL UNIQUE,
        event_type VARCHAR(80) NOT NULL, payload JSONB NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'received', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )""",
    """CREATE TABLE IF NOT EXISTS outbox_events (
        id BIGSERIAL PRIMARY KEY, event_id VARCHAR(120) NOT NULL UNIQUE,
        event_type VARCHAR(80) NOT NULL, payload JSONB NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), published_at TIMESTAMPTZ
    )""",
    "CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events(status, created_at)",
    """CREATE TABLE IF NOT EXISTS campaigns (
        id BIGSERIAL PRIMARY KEY, name VARCHAR(180) NOT NULL,
        channel VARCHAR(20) NOT NULL DEFAULT 'email', status VARCHAR(20) NOT NULL DEFAULT 'draft',
        description TEXT, starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
    )""",
    "CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status)"
]

def ensure_schema(connection) -> None:
    for statement in SCHEMA_STATEMENTS:
        connection.execute(text(statement))
