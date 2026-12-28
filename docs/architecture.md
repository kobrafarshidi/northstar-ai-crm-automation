# Northstar CRM architecture

## Responsibility boundaries

- **Next.js** renders the bilingual CRM interface and proxies browser requests to FastAPI. It does not connect directly to PostgreSQL.
- **FastAPI** validates requests, enforces service API-key authentication, executes CRM business operations, writes audit entries and emits outbox events.
- **PostgreSQL** is the source of truth for leads, companies, contacts, tasks, activities, audit logs, inbound webhook events and outgoing outbox events.
- **n8n Cloud** will orchestrate workflows and AI tools. It must use FastAPI endpoints rather than connecting directly to PostgreSQL.

## CRM data model

- `companies` 1-to-many `contacts`
- `companies` 1-to-many `leads` (optional relation; legacy free-text company is retained)
- `contacts` 1-to-many `leads` (optional relation)
- `leads` 1-to-many `activities`
- `leads` 1-to-many `tasks` (tasks may exist without a lead)
- `audit_logs` records entity-level changes
- `outbox_events` records domain events generated in the same transaction as the CRM change
- `webhook_events` stores inbound events idempotently

## Event flow

1. A user creates or changes a CRM record through Next.js.
2. Next.js proxies the request to FastAPI and adds `X-API-Key` server-side.
3. FastAPI validates the payload and writes the domain change, audit record and outbox event in one database transaction.
4. n8n polls the pending outbox events, executes the corresponding workflow and acknowledges successful processing.
5. Webhook retries use event IDs or `Idempotency-Key` so duplicate requests do not create duplicate records.

## Security boundary

`X-API-Key` is a shared service credential for the MVP. It is kept in environment files and used by the Next.js server proxy or n8n credential storage; it is never placed in client-side JavaScript. `N8N_SHARED_SECRET` optionally protects inbound event callbacks. Use a secure tunnel for cloud-to-local access and never expose PostgreSQL publicly.

## MVP limitations

Interactive human-user authentication, role-based access control, multi-tenant isolation, rate limiting, full retry/dead-letter tooling and production monitoring are not yet included. They should be added before multi-user public deployment. AI scoring/response, Telegram/WhatsApp/Gmail sending, approval workflows and advanced reporting are implemented in the n8n phase.
