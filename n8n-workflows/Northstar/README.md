# Northstar CRM — n8n Workflow Pack

Five importable n8n JSON workflows. No real credentials or API keys are included.

## Workflow status

| File | Purpose | Status |
|---|---|---|
| `01_Northstar_Lead_Processing.json` | Read Outbox, fetch lead, run AI analysis, save analysis, acknowledge after success | Test-ready after URL and credentials are configured |
| `02_Northstar_Human_Approval.json` | Receive a human-review request | Safe scaffold; does not persist an approval decision |
| `03_Northstar_Followup_Scheduler.json` | Read tasks and prepare a due-task report | Read-only; does not message customers or update tasks |
| `04_Northstar_Notifications.json` | Receive and guard notification requests | Safe scaffold; no Telegram/email send node is connected |
| `05_Northstar_Error_Handling.json` | Capture and format workflow errors | Logs/formats details in n8n execution; no external alert |

Do not treat workflows 02–04 as production-ready. Their corresponding CRM endpoints, follow-up policy, and delivery channels have not been verified.

## Setup

1. Import each JSON separately using n8n Cloud → Workflows → Import from File.
2. Replace `https://YOUR_CRM_BASE_URL` with the deployed backend base URL (no trailing slash).
3. In each CRM HTTP Request node, set Authentication to `Generic Credential Type`, choose `Header Auth`, and select/create a credential:
   - Header Name: `X-API-Key`
   - Header Value: the local `API_KEY` value from `.env`
   - Remove the manual placeholder header `REPLACE_WITH_N8N_CREDENTIAL` after attaching the credential.
4. Configure a separate Header Auth credential for the OpenAI node in workflow 01:
   - Header Name: `Authorization`
   - Header Value: `Bearer <OPENAI_API_KEY>`
   - Remove the manual placeholder Authorization header; keep `Content-Type: application/json`.
5. Never put real credentials in workflow JSON, GitHub, or chat. JSON files contain placeholders only.
6. Test workflow 01 manually first. After verifying CRM data, activate it to enable its five-minute Schedule Trigger.

## Workflow 01 endpoints

- `GET /api/integrations/outbox?limit=50`
- `GET /api/leads/{lead_id}`
- `POST /api/leads/{lead_id}/analysis`
- `POST /api/integrations/outbox/{event_id}/ack`

The Outbox event is acknowledged only after the analysis-save request succeeds. Verify the actual response shape of the Outbox and Tasks endpoints against your deployed backend.

## Notes

- Workflow 02 returns `pending`; it does not approve or reject a lead in the CRM.
- Workflow 03 creates a read-only due-task summary.
- Workflow 04 never sends a real message; `send_enabled` is intentionally false.
- Assign workflow 05 as the Error Workflow in each workflow's settings. Importing it does not automatically attach it to all workflows.
- Keep `.env`, `.env.local`, API keys, Telegram tokens, and credential exports out of Git.
