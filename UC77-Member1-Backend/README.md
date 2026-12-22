# UC77 — Invoice & Expense Exception Orchestration

Member 1 backend for the six-member UC77 project. It runs a real compiled LangGraph workflow through FastAPI, persists results and audit events using SQLAlchemy, and routes financial exceptions to human review. Default adapters are clearly labeled deterministic mocks. No paid APIs or model keys are needed locally. This implementation does not perform OCR, machine learning or RAG; those capabilities belong to the connected Member 2–5 services.

## Quick start

Requires Python 3.11+. From this directory:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

On Linux/macOS use `python3 -m venv .venv` and `.venv/bin/python` in place of the Windows commands. Authentication is disabled in the local example. For a shared deployment enable `AUTH_ENABLED=true` and configure distinct strong submitter and approver keys; settings fail startup for missing or weak keys. Store actual secrets outside version control.

This workspace also contains an ignored, local Python 3.11 runtime under `.tools/python` because the host had no installed Python. It can run the project directly:

```powershell
.\.tools\python\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Swagger: http://127.0.0.1:8000/docs, ReDoc: http://127.0.0.1:8000/redoc, OpenAPI: http://127.0.0.1:8000/openapi.json. The checked-in schema snapshot is in `docs/schemas/openapi.json`.

For a separate Member 6 development server, set `CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]` in `.env`, using the actual frontend origins. Restart the backend after changing configuration. The default `[]` permits same-origin use only. Cross-origin requests may send `X-API-Key` and `X-Correlation-ID`; responses expose the correlation header. CORS is browser access configuration, not authentication. No frontend code is included.

`GET /api/v1/workflows?status=pending_approval&limit=50&offset=0` returns `{items,total,limit,offset}` for dashboard history. Omit `status` for all cases. Items are newest-first summaries; use the existing workflow/report endpoint for full findings and audit history. All API timestamps include UTC offsets so browser clients can display local time correctly. See the [Member 6 handoff](docs/FRONTEND_HANDOFF.md).

## First request

```powershell
$body = @{kind='invoice'; invoice_number='INV-DEMO'; vendor_id='V-001'; amount='125000.00'; po_amount='120000.00'; currency='INR'} | ConvertTo-Json
$case = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/v1/documents -ContentType application/json -Body $body
$result = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/workflows/$($case.id)/analyze"
$result | ConvertTo-Json -Depth 20
```

The expected result is `pending_approval` with a ₹5,000 variance. See [integration contracts](docs/INTEGRATION_CONTRACT.md) for every endpoint, all agent JSON samples, credentials and error behavior.

## Architecture

```mermaid
flowchart TD
    UI[Member 6 dashboard] --> API[FastAPI and role checks]
    API --> SUB[Persist submission]
    SUB --> START{Extraction needed?}
    START -->|missing data and reference| DOC[Member 2 document adapter]
    START -->|structured data| VALIDATE[Validate required fields]
    DOC --> VALIDATE
    VALIDATE -->|missing fields| FINAL[Deterministic final decision]
    VALIDATE -->|complete| ID[Atomic duplicate identity reservation]
    ID --> REC[Member 3 reconciliation adapter]
    REC --> FRAUD[Member 4 fraud adapter and safety guards]
    FRAUD --> POLICY[Member 5 policy adapter and limits]
    POLICY --> FINAL
    FINAL --> DB[(Persist results and audit history)]
    DB --> STATUS{Result}
    STATUS --> CORR[Correction required]
    STATUS --> OK[Validated]
    STATUS --> HUMAN[Pending approval or held]
    HUMAN --> DECISION[Authorized human approve or reject]
    DECISION --> DB
    REC -. failure .-> FAILED[Failed with audit event]
    DOC -. failure .-> FAILED
    FRAUD -. failure .-> FAILED
    POLICY -. failure .-> FAILED
```

`app/orchestration/state.py` defines typed shared state; `graph.py` builds and compiles `StateGraph` with conditional edges and asynchronous nodes. Each completed node streams its updates into persistence. `router.py` implements final decision precedence. Business analysis is isolated behind the `AgentAdapter` protocol. The HTTP adapter validates Pydantic responses and identities with per-call timeouts and a total workflow deadline. See the [official LangGraph StateGraph API](https://reference.langchain.com/python/langgraph/graph/state/StateGraph) for the execution primitives used here.

Execution is ordered because policy consumes prior findings. Analysis awaits completion within the initiating HTTP request, while other clients can poll persisted status. The graph is not a durable queue and uses no checkpoint/resume mechanism. Human approval is an atomic REST/database transition following graph completion, outside the graph.

## Rules and safety

- Missing invoice amount/vendor/number or expense amount/employee → correction; field absence is accepted at submission so the workflow can request correction. Invalid types, negative amounts, excess precision and unknown fields → 422.
- PO amount mismatch or policy violation → pending approval.
- Duplicate invoice, high-risk vendor, changed payment details or high transaction value → held.
- Unsupported policy currency → held; no implicit FX conversion.
- No warning/high findings after all configured checks → validated.
- Agent failure, invalid response or timeout → failed; partial results remain visible.
- Human approval records a reviewed case only. Every response has `payment_authorized=false`; there is no payment API or payment tool.

Local thresholds default to INR 10,000 expense and INR 1,000,000 high value. Business thresholds must be configured for the deployment. The mocks provide baseline examples, not a complete enterprise policy library. Duplicate detection uses a unique normalized vendor/invoice identity, not similarity matching. A valid invoice without a PO is permitted; PO-required rules can be supplied by Member 3/5. Recommendations are advisory and cannot override deterministic controls.

## Tests and demonstration

```powershell
python -m pytest -q
python -m scripts.demo
python -m scripts.export_schemas
```

Use the chosen Python executable in place of `python` if needed. The demo uses a fresh temporary SQLite database and executes scenarios in order so scenario 3 duplicates scenario 1. It writes [full traceable results](sample_data/demo_results.json), including reasons, findings, agent provenance and audit events.

| Scenario | Expected status |
|---|---|
| Valid invoice | `validated` |
| ₹125,000 invoice vs ₹120,000 PO | `pending_approval` with ₹5,000 difference |
| Duplicate vendor/invoice identity | `held` |
| Missing invoice number | `correction_required` |
| High vendor risk / changed payment details | `held` |
| ₹15,000 expense above ₹10,000 limit | `pending_approval` |

Tests cover the six scenarios, conditional graph paths, extraction, persistence, approval/rejection, role enforcement, repeat-action conflicts, invalid inputs, correlation propagation, timeout/failure handling, HTTP adapter contracts, concurrency and safety gates. [Verification notes](docs/VERIFICATION.md) record checks actually completed and remaining limits.

For a running backend, `python -m scripts.smoke_http --base-url http://127.0.0.1:8000 --origin http://localhost:5173` also checks browser preflight, listing and timestamp behavior. Configure that origin first; omit `--origin` for same-origin checks. The smoke script targets local mock mode with authentication disabled and creates a verification-only invoice that it then rejects.

## Integrating teammates

Set `INTEGRATION_MODE=http` and configure each full service endpoint URL. Member services implement the generated request/response schema in [docs/schemas](docs/schemas). `AGENT_API_KEY` is for outbound agent calls; `API_KEY` and `APPROVER_API_KEY` are separate inbound roles. Member 6 uses the versioned REST API, including paginated approval listing. No central graph changes are needed when replacing mocks with conforming services. `document_ref` is an opaque storage reference, not a raw upload; Member 2 owns file access and OCR.

## Persistence and deployment

SQLite is the local default. For PostgreSQL use `DATABASE_URL=postgresql+psycopg://...` with externally supplied credentials. Models use portable SQLAlchemy JSON, timestamps, foreign keys and string IDs. Tests exercise SQLite; PostgreSQL deployment requires its own integration run. Table creation on startup is suitable for a demo; use migrations and a dedicated migration job before maintaining an evolving shared production database.

```powershell
docker build -t uc77-backend .
docker volume create uc77-data
docker run --rm -p 8000:8000 --env-file .env -e DATABASE_URL=sqlite:////data/uc77.db -v uc77-data:/data uc77-backend
```

The container runs as a non-root user with a health check. When using HTTP agents in Docker, service URLs must resolve from inside the container. `requirements.txt` defines supported ranges; `requirements-lock.txt` captures the exact verified Windows environment. Use the ranges for cross-platform builds because the lock includes platform-specific dependencies. Pin a separate Linux lock for a reproducible deployment image.

Before shared production use, connect real member services, add OIDC identities/roles and ownership scopes, TLS, gateway request limits/rate limiting, database migrations, and a durable job/checkpoint system. The current key model grants each role access to all workflows. Audit events are append-only through the application API but are not cryptographically tamper-proof. Avoid placing sensitive financial values into application logs.

Atomic status claims prevent repeated starts and concurrent decisions. A hard process crash can leave a `running` workflow; there is deliberately no automatic replay of agent calls. An operator must investigate and reconcile it, then submit a fresh revision as needed. Duplicate reservations are conservative and retained after rejection/failure. No automatic payment or external mutation is performed.

## Layout and contribution

`app/api`: transport and approvals; `app/core`: configuration, security and logging; `app/models`: validation/contracts; `app/database`: persistence; `app/integrations`: mock and HTTP adapters; `app/orchestration`: typed LangGraph; `app/services`: execution lifecycle; `tests`: behavioral verification; `scripts`: reproducible demos/schema export.

For a placement interview, see [Member 1 contribution](docs/INTERVIEW.md). The deliverable is an orchestration backend with tested integration boundaries, deterministic safeguards and explainable traces; teammate AI capabilities remain clearly separated.
