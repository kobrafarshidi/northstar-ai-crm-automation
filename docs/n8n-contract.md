# FastAPI ↔ n8n contract

Base URL is the externally reachable FastAPI URL provided by a secure tunnel. Never use the PostgreSQL port for integration.

## Authentication

All `/api/*` endpoints require:

```http
X-API-Key: <CRM_API_KEY>
```

Inbound callbacks to `/api/events` accept `X-Webhook-Secret` or `X-Northstar-Webhook-Secret` when `N8N_SHARED_SECRET` is configured. For the Backend-to-Workflow-04 notification call, the Backend sends `X-Northstar-Webhook-Secret`; configure the Workflow 04 Header Auth credential with that exact header name and the same value as `N8N_SHARED_SECRET`.

## Main CRM tools

| Tool | Method | Endpoint | Purpose |
|---|---|---|---|
| List leads | GET | `/api/leads?q=...&status=...` | Find prospects |
| Create lead | POST | `/api/leads` | Create a prospect |
| Get lead | GET | `/api/leads/{lead_id}` | Get lead + activities + tasks |
| Update lead | PATCH | `/api/leads/{lead_id}` | Change status/owner/details |
| Save AI analysis | POST | `/api/leads/{lead_id}/analysis` | Save score, priority and AI summary |
| Create task | POST | `/api/tasks` | Create a follow-up |
| List tasks | GET | `/api/tasks` | Read pending tasks |
| List activities | GET | `/api/activities` | Read customer history |
| Pipeline | GET | `/api/pipeline` | Counts and leads by stage |

Lead creation should include an `Idempotency-Key` header containing a stable source event ID when the caller may retry the request. The key is stored with the lead so retries return the existing record.

## Durable outbound event queue

1. Poll pending records:

```http
GET /api/integrations/outbox?limit=50
X-API-Key: <CRM_API_KEY>
```

2. Process the event in n8n. Do not acknowledge before the workflow succeeds.
3. Acknowledge it:

```http
POST /api/integrations/outbox/{event_id}/ack
X-API-Key: <CRM_API_KEY>
```

The event row is created in the same transaction as the CRM update. If n8n is temporarily offline, pending events remain in PostgreSQL.

## Inbound event receiver

```http
POST /api/events
X-API-Key: <CRM_API_KEY>
X-Webhook-Secret: <N8N_SHARED_SECRET>
Content-Type: application/json

{
  "event_id": "stable-source-event-id",
  "event_type": "message.received",
  "payload": {
    "source": "telegram",
    "customer_name": "Example Customer",
    "message": "I need an AI automation system"
  }
}
```

The `event_id` is unique. Repeating the same ID returns `duplicate: true` and does not insert a second event.

## Event types currently emitted by CRM

`lead.created`, `lead.updated`, `lead.deleted`, `lead.qualified`, `lead.high_priority`, `company.created`, `company.updated`, `company.deleted`, `contact.created`, `contact.updated`, `contact.deleted`, `task.created`, `task.updated`, `task.deleted`, `activity.created`.

## Example lead qualification payload

```json
{
  "lead_score": 85,
  "priority": "high",
  "customer_need": "AI Automation",
  "budget": 3000,
  "purchase_timeline": "Next month",
  "ai_summary": "Interested in automation for a small business",
  "recommended_action": "Schedule a discovery call"
}
```

The score and summary are examples; n8n must validate model output before calling the analysis endpoint. High-impact customer communication should use a human approval step before sending.


## Operational safety

- n8n Cloud must use an HTTPS-reachable Backend URL; `localhost` is not reachable from n8n Cloud.
- Expose only FastAPI port 8000 through a temporary HTTPS tunnel for local tests. Never expose PostgreSQL.
- Use an n8n Header Auth credential for `X-API-Key`; do not hardcode secrets in workflow JSON.
- Do not acknowledge Outbox events until all processing steps succeed. The included monitor workflow intentionally does not acknowledge events.
- See `n8n-workflows/README-SETUP-FA.md` for the guided setup.
