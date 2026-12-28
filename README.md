# Northstar CRM — Local MVP

This repository is the local system of record for the **AI CRM & Autonomous Sales Agent** project.

## Technology

- Frontend: Next.js 15, React 19, TypeScript
- Backend: FastAPI, Pydantic, SQLAlchemy Core
- Database: PostgreSQL 16
- Local infrastructure: Docker Compose
- Automation: n8n Cloud (connected in the next phase)

## Implemented CRM modules

- Leads: create, search, filter by stage, inspect details, edit, update stage, soft-delete, add activity notes.
- Companies: create, edit, list, soft-delete.
- Contacts: create, edit, list, soft-delete.
- Sales pipeline: seven stages, with live lead data and stage changes.
- Tasks and follow-ups: create, edit, mark complete/reopen, soft-delete, due date, priority and owner.
- Activity history: notes, calls, emails, meetings, messages and system events.
- Audit log: records important API changes.
- n8n integration contract: API-key authentication, webhook-event idempotency, lead-create idempotency header and durable transactional outbox.
- Existing dashboard, bilingual English/Persian UI and RTL/LTR support are retained.

## Important scope boundary

The local CRM is a working MVP, not yet a full multi-user commercial CRM. API-key authentication is for trusted service-to-service access (including n8n). Interactive user login, role-based permissions, password reset, production-grade rate limiting, and organization tenancy are not implemented yet. AI agents, outbound messaging, campaigns and n8n workflows are intentionally left for the automation phase.

## Install/update on Windows

1. Back up the existing project folder.
2. Extract this project archive and copy its contents into the existing project root. Allow source files to be replaced.
3. **Keep your existing root `.env` and `frontend/.env.local` files.** They are intentionally not included in this archive.
4. Make sure root `.env` contains `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `API_KEY`.
5. Make sure `frontend/.env.local` contains `CRM_API_URL=http://localhost:8000` and `CRM_API_KEY` with the same value as root `API_KEY`.
6. From the project root, run `docker compose up --build -d`.
7. Check `docker compose ps` and `Invoke-RestMethod http://localhost:8000/health`.
8. In another PowerShell terminal, run `cd frontend`, `npm run build`, then `npm run dev`.
9. Open `http://localhost:3000`. API docs are at `http://localhost:8000/docs`.

The FastAPI service runs idempotent schema updates on startup. It adds the new tables and columns to the existing PostgreSQL volume. Do not run `docker compose down -v`; that deletes the database volume.

## n8n connection contract

- All `/api/*` routes except `/health` require `X-API-Key`.
- Lead creation accepts `Idempotency-Key` to avoid duplicate creation on webhook retries.
- CRM changes write an outbox event in the same PostgreSQL transaction.
- n8n polls `GET /api/integrations/outbox`, processes the event, then calls `POST /api/integrations/outbox/{event_id}/ack`.
- `POST /api/events` stores incoming events idempotently by `event_id`; when `N8N_SHARED_SECRET` is configured, it also requires `X-Webhook-Secret`.
- Use a secure tunnel for n8n Cloud to reach FastAPI. Do not expose PostgreSQL port 5432 to the public internet.

See [`docs/n8n-contract.md`](docs/n8n-contract.md) for request examples and [`docs/architecture.md`](docs/architecture.md) for the separation of responsibilities.
