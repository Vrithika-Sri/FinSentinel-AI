# Member 6 backend handoff

The backend is ready for a frontend to consume without changes to the LangGraph nodes. Default mode is explicitly simulated (`INTEGRATION_MODE=mock`); no OCR, ML or RAG is performed. This handoff does not include frontend code.

## Local connection

Default API base is `http://127.0.0.1:8000/api/v1`. Use the actual port if 8000 is occupied. Swagger and OpenAPI are at `/docs` and `/openapi.json` on the same host. Configure `CORS_ORIGINS=["http://localhost:5173"]` in backend `.env` for a Vite dev server, or replace it with the exact origin the browser uses. `localhost` and `127.0.0.1` are different origins. Restart after configuration changes.

For a controlled local demo, `AUTH_ENABLED=false`. In a shared environment enable authentication and send `X-API-Key`; only the approver credential may make approval decisions. Do not bundle shared production secrets into publicly served frontend assets; use an authenticated gateway/session layer for real deployment. `reviewer` is a display identity in this module, not a verified personal identity.

## Request sequence

1. `POST /documents` with the `Document` JSON body. Retain the returned workflow `id` and `correlation_id`. A 201 means submitted, not analyzed. Structured invoice data needs amount, vendor ID and invoice number; expenses need amount and employee ID. Missing required business fields route to correction during analysis. Malformed input is rejected with 422.
2. `POST /workflows/{id}/analyze`. This HTTP request waits for the bounded graph execution. Configure the frontend timeout above `WORKFLOW_TIMEOUT_SECONDS` (default 60 seconds), for example 70 seconds. Disable repeated starts; the backend returns 409 if already started. Financial amounts should be sent as decimal strings.
3. While analysis is in progress, another request may poll `GET /workflows/{id}` at a modest interval such as two seconds. Continue while status is `running`; stop on a terminal analysis status. On a network timeout, fetch current status before attempting anything else. The analysis endpoint returns 200 with `status=failed` for a completed failed run, so inspect the JSON status as well as the HTTP status.
4. Populate dashboard history with `GET /workflows?limit=50&offset=0`, optionally adding `status`. The response has `items`, `total`, `limit`, and `offset`. Items are newest-first summaries. Use `GET /workflows/{id}/report` for full findings, agent results and ordered audit history.
5. Populate the actionable queue with `GET /approvals?limit=50&offset=0`. This existing endpoint returns an array, including only `held` and `pending_approval` workflows.
6. For either actionable status, an authorized reviewer sends `POST /approvals/{id}` with `decision` (`approve`/`reject`), `reviewer` and `reason`. A successful response changes status to `approved` or `rejected`. Refresh the queue and history. A 409 means the case is no longer actionable; refetch it.

## Status mapping

| Status | Suggested UI behavior |
|---|---|
| `submitted` | Enable start analysis |
| `running` | Show progress; poll status |
| `correction_required` | Show missing-field reason; submit a corrected new case |
| `pending_approval` | Show findings and reviewer actions |
| `held` | Emphasize high-risk findings and authorized review requirement |
| `validated` | Checks completed with no actionable exceptions |
| `approved` / `rejected` | Show recorded human decision; disable further decisions |
| `failed` | Show audit stage and safe error type; request operator investigation |

No state authorizes or executes payment. `payment_authorized` is always false. Corrections are new submissions; there is no edit/retry endpoint. Duplicate identities are conservative and retained even after a rejected/failed run, so repeated invoice identities require review.

## Display and error details

- Render currency values from decimal strings, preserving money precision. No FX conversion is provided.
- Timestamps include UTC offsets; browsers may convert them to user-local time.
- Display findings with `code`, `severity`, `source` and `message`, plus the final reason. Advisory recommendations do not determine payment or review authority.
- Agent results expose `mode=mock` in local simulation and `mode=service` for validated remote responses. Make simulation mode visible during demonstrations.
- Optional request header `X-Correlation-ID` accepts 1–100 letters, digits, dots, underscores or hyphens. Invalid/missing values are replaced. Response headers echo the request correlation ID; the workflow retains its original submission correlation ID for its agent calls.
- 401 means missing/invalid API credential, 403 insufficient approval role, 404 unknown workflow, 409 state conflict, and 422 invalid input. FastAPI validation errors are in `detail`; do not assume every `detail` has the same string/list shape.

Machine-readable schemas are in `docs/schemas`, and full actual mock reports are in `sample_data/demo_results.json`. Frontend contract behavior is covered by `tests/test_frontend_integration.py`; HTTP agent graph coordination is simulated and verified in `tests/test_http_graph.py`. Live teammate services still require their own acceptance checks.
