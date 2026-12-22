# FinSentinel AI — Multi-Agent Invoice & Expense Exception Handling

FinSentinel AI is an enterprise accounts payable and expense exception-handling platform combining a **React + TypeScript + Tailwind CSS** operational dashboard with a **FastAPI + LangGraph + SQLAlchemy** orchestration backend.

In its current local demonstration configuration (`INTEGRATION_MODE=mock`, `AUTH_ENABLED=false`), the frontend connects live to the FastAPI backend for structured document submission, multi-agent workflow analysis, paginated workflow history, detailed audit/finding reports, and human approval decisions, while preserving earlier Phases 1–6 dashboard analytics and mock datasets alongside the live modules.

---

## 1. Problem Statement & Objectives

### Problem Statement
Accounts Payable (AP) and finance control teams process high volumes of vendor invoices and employee expenses that frequently involve purchase order (PO) mismatches, missing fields, duplicate submissions, high-risk vendor profiles, and bank-detail changes. Manual triage across spreadsheets slows down processing and weakens audit traceability.

### Objectives
- **Structured Intake:** Accept typed invoice and expense payloads with exact decimal precision (`Decimal` strings) and correlation IDs (`X-Correlation-ID`).
- **Deterministic Multi-Agent Orchestration:** Execute a bounded, ordered LangGraph `StateGraph` pipeline across document extraction, field validation, duplicate identity reservation, reconciliation, fraud checks, and policy evaluation.
- **Explainable Governance:** Persist every finding (`code`, `severity`, `source`, `message`), agent result, and ordered audit event so finance controllers can inspect full evidence before deciding.
- **Human-in-the-Loop Controls:** Route exceptions (`pending_approval`) and high-risk cases (`held`) to human reviewers for explicit `approve` or `reject` decisions while enforcing `payment_authorized = false` across every workflow state.

---

## 2. Key Features

### Live FastAPI Backend Features (Phase 7 Integration)
- **Invoice & Expense Submission** (`/invoices` → *Backend Document Submission & Workflow Analysis*):
  - Submits structured JSON (`kind`, `invoice_number`, `vendor_id`, `employee_id`, `amount`, `currency`, `po_amount`, `po_currency`, `document_ref`, `vendor_risk`, `payment_details_changed`) via `POST /api/v1/documents`.
  - Preserves exact decimal strings without JavaScript floating-point rounding and distinguishes submission (`HTTP 201`, status `submitted`) from analysis.
- **Workflow Analysis Execution & Timeout Recovery**:
  - Triggers bounded backend execution via `POST /api/v1/workflows/{id}/analyze` with a `75000 ms` client timeout (`> 60s` backend limit).
  - Automatically polls `GET /api/v1/workflows/{id}` on timeout before allowing any retry, and blocks duplicate starts (`HTTP 409` handling).
- **Backend Workflow History** (`/invoices` & `/approvals` → *Backend Workflow History*):
  - Fetches newest-first persisted records from `GET /api/v1/workflows`.
  - Supports server-side filtering across all 9 backend statuses (`submitted`, `running`, `correction_required`, `pending_approval`, `held`, `validated`, `approved`, `rejected`, `failed`) and backend pagination (`limit` & `offset`).
- **Detailed Workflow Reports Modal**:
  - Fetches `GET /api/v1/workflows/{id}/report` to display submitted payload values, findings, agent recommendations & execution mode (`mock` / `service`), backend reason, timestamps, and ordered audit history.
- **Backend Approval Queue & Decisions** (`/approvals` → *Backend Approval Queue*):
  - Lists actionable `held` and `pending_approval` workflows from `GET /api/v1/approvals`.
  - Allows reviewers to inspect full reports before submitting `approve` or `reject` decisions via `POST /api/v1/approvals/{id}` with a required `3–2000` character reason and display-only reviewer name, automatically refreshing the queue and workflow history and handling `HTTP 409`, `401`, and `403`.

### Preserved Frontend UI Modules (Phases 1–6 · Mock Data / Local Simulation)
- **Phase 1 — Executive Finance Overview (`/`)**: KPI cards, invoice processing & exception distribution charts, quick actions, and global search.
- **Phase 2 — Simulated File Dropzone & Invoice Ledger (`/invoices`)**: Local PDF/PNG/JPG simulation queue (`InvoiceUploadZone`) and searchable mock Invoice Ledger (`InvoiceTable` + `InvoiceDetailModal`).
- **Phase 3 — Exception Management (`/exceptions`)**: Exception dashboard, category/severity filters, discrepancy breakdown, and resolution notes.
- **Phase 4 — Fraud & Risk Detection (`/fraud-risk`)**: Risk scoring breakdown, duplicate detection, vendor risk profiles, GSTIN checks, transaction anomalies, and fraud alert investigation.
- **Phase 5 — Simulated Multi-Tier Approvals (`/approvals`)**: 3-tier role simulator (`Department Manager`, `Finance Controller`, `CFO`), KPIs, analytics charts, and simulated queue/history.
- **Phase 6 — Audit Trail & Activity Monitoring (`/audit-trail`)**: Client-side `AuditContext` event log, analytics, filtering, and JSON/CSV export.
- **Settings (`/settings`)**: Workspace and policy configuration placeholder view.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React `19.3`, TypeScript `~6.0`, Vite `8.4`, Tailwind CSS `4.3` (`@tailwindcss/vite`), React Router `7.18`, Axios `1.21`, Recharts `3.11`, Lucide React `1.84`, ESLint `10.15` |
| **Backend API** | Python `3.11+` (verified on Python `3.13.7`), FastAPI (`>=0.115,<1`), Uvicorn (`>=0.30,<1`), Pydantic (`>=2.9,<3`), Pydantic Settings (`>=2.6,<3`), HTTPX (`>=0.27,<1`) |
| **Orchestration** | LangGraph `StateGraph` (`langgraph>=1.0,<2`), typed shared `AgentAdapter` interface (`MockAdapter` / `HttpAdapter`), deterministic decision precedence router |
| **Database & Persistence** | SQLite (`sqlite:///./uc77.db` default) via SQLAlchemy `2.0+`; portable models ready for PostgreSQL (`psycopg[binary]>=3.2,<4`) |
| **Testing & Tooling** | Pytest (`>=8,<10`), `pytest-asyncio`, FastAPI `TestClient`, TypeScript (`tsc -b`), ESLint |

---

## 4. System Architecture & Workflow

```mermaid
flowchart TD
    UI["Frontend Dashboard (React + Vite :5175)"] -->|HTTP + X-Correlation-ID| API["FastAPI REST API (/api/v1 :8001)"]
    API -->|POST /documents| DB[(SQLite / SQLAlchemy Store)]
    API -->|POST /workflows/id/analyze| GRAPH["LangGraph Compiled StateGraph"]

    GRAPH --> DOC["Document Adapter (Member 2 / Mock)"]
    DOC --> VAL["Field Validation Guard"]
    VAL -->|Missing business fields| FINAL["Deterministic Decision Router"]
    VAL -->|Complete fields| ID["Atomic Duplicate Identity Reservation"]
    ID --> REC["Reconciliation Adapter (Member 3 / Mock)"]
    REC --> FRAUD["Fraud Adapter & Guards (Member 4 / Mock)"]
    FRAUD --> POL["Policy Adapter & Limits (Member 5 / Mock)"]
    POL --> FINAL
    FINAL --> DB

    DB -->|GET /approvals| QUEUE["Approval Queue UI (/approvals)"]
    QUEUE -->|POST /approvals/id (approve/reject)| API
    API -->|Audit + Status Transition (payment_authorized=false)| DB
```

### Workflow Lifecycle & Guardrails
1. **Submit (`POST /api/v1/documents`)**: Persists the document with status `submitted` and HTTP `201`. Missing business fields are permitted at intake so analysis can route them to `correction_required`; invalid types, negative/zero invoice amounts, >2 decimal digits, lowercase currency codes, or unknown keys return `HTTP 422`.
2. **Analyze (`POST /api/v1/workflows/{id}/analyze`)**: Claims `submitted` → `running` atomically (returning `HTTP 409` if already started) and executes the bounded LangGraph workflow (`WORKFLOW_TIMEOUT_SECONDS=60`). Returns `HTTP 200` with terminal status:
   - `validated` — checks passed with no actionable warnings/holds
   - `correction_required` — required invoice (`amount`, `vendor_id`, `invoice_number`) or expense (`amount`, `employee_id`) fields missing
   - `pending_approval` — PO variance or expense threshold breach requiring human review
   - `held` — duplicate invoice identity, high vendor risk, changed payment details, high transaction value, or unsupported policy currency
   - `failed` — agent/adapter failure or timeout (partial results and failure audit stage preserved)
3. **Human Review (`POST /api/v1/approvals/{id}`)**: Valid only for `held` or `pending_approval` workflows (otherwise returns `HTTP 409`). Transitions status to `approved` or `rejected` with an append-only audit entry.
4. **Payment Safety**: Every summary, report, and decision response enforces `payment_authorized: false`. Approval records review governance only and never initiates or authorizes payment.

---

## 5. Project Folder Structure

```text
FinSentinel-AI/
├── .gitignore                                 # Excludes .venv, node_modules, dist, .env, *.db, caches, *.zip
├── README.md                                  # Root project documentation
├── frontend/                                  # React + TypeScript + Vite application (Member 6)
│   ├── .env.example                           # Safe frontend env template (copy to .env.local locally)
│   ├── package.json                           # Frontend dependencies & scripts (dev, build, lint)
│   ├── vite.config.ts                         # Vite config (port: 5175, strictPort: true)
│   └── src/
│       ├── App.tsx                            # Router setup (/, /invoices, /approvals, etc.)
│       ├── types/
│       │   ├── backend.ts                     # TypeScript contracts aligned with FastAPI schemas
│       │   └── finance.ts                     # Frontend domain types (Phases 1–6)
│       ├── services/
│       │   ├── apiClient.ts                   # Shared Axios instance (VITE_API_BASE_URL)
│       │   ├── backendWorkflowService.ts      # FastAPI service + 75s timeout + error normalization
│       │   ├── financeService.ts              # Local mock data service (Phases 1–5)
│       │   ├── auditService.ts                # Local audit service (Phase 6)
│       │   └── formatters.ts                  # Currency, file size, and date formatters
│       ├── data/                              # Static mock datasets (mock*.ts for Phases 1–6)
│       ├── context/                           # Client-side AuditContext (Phase 6)
│       ├── pages/                             # Route pages (Overview, Invoices, Approvals, etc.)
│       └── components/
│           ├── invoices/                      # Live BackendSubmissionPanel, HistorySection, ReportModal + Phase 2 mock components
│           ├── approvals/                     # Live BackendApprovalQueueSection, DecisionModal + Phase 5 mock components
│           ├── dashboard/, exceptions/, risk/, audit/, layout/, ui/
└── UC77-Member1-Backend/                      # FastAPI + LangGraph backend (Member 1)
    ├── .env.example                           # Safe backend env template (copy to .env locally)
    ├── requirements.txt                       # Python package constraints
    ├── pytest.ini                             # Pytest configuration (asyncio_mode = auto)
    ├── Dockerfile                             # Non-root container build definition
    ├── app/
    │   ├── main.py                            # FastAPI app factory, CORS, X-Correlation-ID middleware
    │   ├── api/                               # routes.py (/health, /documents, /workflows) & approvals.py (/approvals)
    │   ├── core/                              # config.py, security.py (X-API-Key checks), logging.py
    │   ├── models/                            # contracts.py (Pydantic schemas with extra='forbid')
    │   ├── database/                          # store.py (SQLAlchemy models & atomic transitions)
    │   ├── orchestration/                     # state.py, graph.py (LangGraph), router.py
    │   ├── integrations/                      # adapters.py (MockAdapter & HttpAdapter)
    │   └── services/                          # workflows.py (WorkflowService execution lifecycle)
    ├── docs/                                  # FRONTEND_HANDOFF.md, INTEGRATION_CONTRACT.md, STATUS_REPORT.md, VERIFICATION.md, schemas/
    ├── sample_data/                           # demo_results.json
    ├── scripts/                               # demo.py, export_schemas.py, smoke_http.py
    └── tests/                                 # 59 automated pytest tests
```

---

## 6. Prerequisites & Software Requirements

- **Operating System:** Windows 10 / 11 with **PowerShell**
- **Git:** Git CLI (`git --version`)
- **Python:** Python `3.11+` (tested with Python `3.13.7`)
- **Node.js & npm:** Node.js `18+` / `20+` LTS and `npm`
- **Browser:** Modern Chromium/Edge/Firefox browser

Verify tools in PowerShell:

```powershell
git --version
py --version
node --version
npm --version
```

Clone the repository from GitHub and open the project root:

```powershell
git clone <your-repository-url>
cd FinSentinel-AI
```

---

## 7. Backend Setup & `.env.example` Configuration (Windows PowerShell)

1. Navigate to the backend directory and create a Python virtual environment:

```powershell
cd UC77-Member1-Backend
py -3.11 -m venv .venv
```

*(If `py -3.11` is not installed, use `python -m venv .venv` with Python 3.11+.)*

2. Install Python dependencies:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

3. Create `.env` from `.env.example`:

```powershell
Copy-Item .env.example .env
```

4. Edit `UC77-Member1-Backend\.env` and **set `CORS_ORIGINS` to allow the Vite frontend** (`http://localhost:5175`):

```env
DATABASE_URL=sqlite:///./uc77.db
INTEGRATION_MODE=mock
AUTH_ENABLED=false
# Required when AUTH_ENABLED=true. Use different strong secrets.
API_KEY=
APPROVER_API_KEY=
AGENT_API_KEY=
DOCUMENT_SERVICE_URL=http://localhost:8002/analyze
RECONCILIATION_SERVICE_URL=http://localhost:8003/analyze
FRAUD_SERVICE_URL=http://localhost:8004/analyze
POLICY_SERVICE_URL=http://localhost:8005/analyze
AGENT_TIMEOUT_SECONDS=10
WORKFLOW_TIMEOUT_SECONDS=60
EXPENSE_LIMIT=10000
HIGH_VALUE_LIMIT=1000000
POLICY_CURRENCY=INR
# Exact browser origins; JSON list. Keep [] for same-origin-only access.
CORS_ORIGINS=["http://localhost:5175"]
```

> **Important:** `http://localhost:5175` and `http://127.0.0.1:5175` are different browser origins. Restart Uvicorn whenever `.env` changes.

5. Start the FastAPI backend on port `8001` (Terminal 1):

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

---

## 8. Frontend Setup & Configuration (Windows PowerShell)

1. Open a second PowerShell terminal in `frontend/`:

```powershell
cd frontend
npm install
```

2. Create `frontend\.env.local` from `.env.example` so Vite points to the FastAPI backend API base URL:

```powershell
Copy-Item .env.example .env.local
```

Verify `frontend\.env.local` contains:

```env
VITE_API_BASE_URL=http://127.0.0.1:8001/api/v1
```

3. Confirm `frontend\vite.config.ts` locks the dev server to port `5175` (`port: 5175`, `strictPort: true`) so CORS matches `UC77-Member1-Backend\.env`.

4. Start the Vite development server on port `5175` (Terminal 2):

```powershell
npm run dev
```

---

## 9. Application & API URLs

| Service / View | URL |
|---|---|
| **Frontend Dashboard (Overview)** | `http://localhost:5175/` |
| **Invoice Submission, Analysis & Workflow History** | `http://localhost:5175/invoices` |
| **Backend & Simulated Approval Queue** | `http://localhost:5175/approvals` |
| **Backend API Base** | `http://127.0.0.1:8001/api/v1` |
| **Backend Health Check** | `http://127.0.0.1:8001/api/v1/health` |
| **Swagger Interactive Docs** | `http://127.0.0.1:8001/docs` |
| **ReDoc API Reference** | `http://127.0.0.1:8001/redoc` |
| **OpenAPI Schema JSON** | `http://127.0.0.1:8001/openapi.json` |

---

## 10. Browser Testing Guide (End-to-End Walkthrough)

Ensure both servers are running (`127.0.0.1:8001` and `localhost:5175`), then test in Chrome/Edge:

### A. Document Submission (`HTTP 201`) & Validation (`HTTP 422`)
1. Open `http://localhost:5175/invoices`.
2. Locate **Backend Document Submission & Workflow Analysis** (top card).
3. **Test `422` validation:** Click **Fill Sample Invoice**, change **Amount** to `-1` (or `1.001`) or **Currency** to `inr`, and click **Submit Document**. Verify a **Validation Error (HTTP 422)** alert displays field-level details.
4. **Test valid submission:** Click **Fill Sample Invoice** (or **Fill High-Risk Sample**), then click **Submit Document**.
   - Verify loading state (`Submitting Document...`).
   - Verify blue confirmation banner: **"Document submitted to backend — not yet analyzed"**, with saved `Workflow ID`, `Correlation ID`, status `Submitted (Not Analyzed)`, and `Payment Authorized: false`.

### B. Workflow Analysis
1. Click **Start Analysis** in the **Active Backend Workflow** box.
2. Verify the progress notice (`Analyzing (Xs / max 75s)...`).
3. Verify the returned status updates (`Validated` for matching low-risk sample; `Held (High Risk)` for high-risk sample; `Pending Approval` for PO variance or expense over ₹10,000), findings render with severity/code/source/message, agent results display `mode: mock`, **Start Analysis** disables to prevent duplicate starts, and **`payment_authorized: false`** remains visible.
4. **Optional `correction_required` check:** Click **Reset**, enter only an `Invoice Number`, submit, and run **Start Analysis** → routes to `Correction Required`.

### C. Workflow History, Filtering, Pagination & Reports
1. Scroll to **Backend Workflow History** on `http://localhost:5175/invoices`.
2. Confirm newly created workflows appear newest-first (separate from the Phase 2 Mock Invoice Ledger below).
3. Switch **Status Filter** (`All Statuses`, `validated`, `held`, `pending_approval`, `approved`, `rejected`, etc.) and verify empty states show **Clear Filter**.
4. Set **Per page** to `5` (submit >5 test records to span pages) and test **Previous** / **Next** pagination controls.
5. Click **View Details** on any row to open **Backend Workflow Report** and inspect `Submitted Document Payload`, `Findings`, `Agent Results`, `Audit Entries`, and `payment_authorized: false`.

### D. Backend Approval Queue & Decisions
1. Submit and analyze a **Fill High-Risk Sample** on `/invoices` so a `held` (or `pending_approval`) workflow exists.
2. Open `http://localhost:5175/approvals`.
3. In **Backend Approval Queue** (top card, above the Phase 5 Simulated Multi-Tier Approval divider), click **Inspect Report** to verify evidence before deciding.
4. Click **Approve** or **Reject**:
   - Confirm reasons shorter than 3 characters are blocked.
   - Enter a Reviewer Display Name (note states display-only, not authenticated identity) and a reason (`3–2000` characters), then confirm.
   - Verify confirmation banner shows `approved` or `rejected` with **`payment_authorized` remaining `false`**, the row clears from **Backend Approval Queue**, and **Backend Workflow History** below updates immediately with the new status and audit entry.
5. **Test `HTTP 409` conflict handling:** Open the decision dialog in one browser tab, decide the same workflow in a second tab (or via Swagger `/docs`), then submit in the first tab to see the amber conflict alert and automatic queue/history refresh.

---

## 11. Team Member Responsibilities

Documented in `UC77-Member1-Backend/docs/INTEGRATION_CONTRACT.md` and `UC77-Member1-Backend/README.md`:

| Member | Component / Ownership |
|---|---|
| **Member 1** | Central FastAPI REST backend, LangGraph `StateGraph` orchestration, SQLAlchemy persistence, audit log, HTTP/Mock adapters, schema exports, and deterministic safety gates |
| **Member 2** | `document` agent service — extracts structured fields from an opaque `document_ref` |
| **Member 3** | `reconciliation` agent service — compares invoice, PO, and financial records |
| **Member 4** | `fraud` agent service — assesses duplicate and fraud risk signals |
| **Member 5** | `policy` agent service — checks policy compliance and provides advisory recommendations |
| **Member 6** | Frontend React/TypeScript dashboard, Phases 1–6 modules, and Phase 7 live integration (submission, analysis, history, reports, and approval decision UI) |

---

## 12. Verification & Automated Test Results

All checks passed after the final Phase 7 integration changes:

- **Frontend TypeScript + Production Build (`frontend/`):**
  ```powershell
  npm run build
  ```
  Result: **PASS** (`tsc -b && vite build` exited with code `0`, `2910` modules transformed; Vite advises chunk splitting for bundles `> 500 kB`).

- **Frontend Linting (`frontend/`):**
  ```powershell
  npm run lint
  ```
  Result: **PASS** (`eslint .` exited with code `0`, `0` errors, `0` warnings).

- **Backend Test Suite (`UC77-Member1-Backend/`):**
  ```powershell
  .\.venv\Scripts\python.exe -m pytest -q
  ```
  Result: **PASS** (**`59 passed`** across `test_concurrency.py`, `test_frontend_integration.py`, `test_guards.py`, `test_http_graph.py`, `test_integrations.py`, and `test_workflows.py`).

- **Live API & CORS Checks:** Verified `GET /api/v1/health` (`200 OK`, `integration_mode: mock`, `authentication_enabled: false`), `OPTIONS /api/v1/documents` CORS preflight for `http://localhost:5175`, `GET /api/v1/workflows`, `GET /api/v1/approvals`, and `404` handling.

---

## 13. Current Limitations & Security Notes

1. **Mock Integration Mode (`INTEGRATION_MODE=mock`):** Default adapters in `UC77-Member1-Backend` are deterministic simulations. No live OCR, ML, RAG, or external Member 2–5 HTTP services are invoked unless configured with `INTEGRATION_MODE=http`.
2. **Local Authentication Disabled (`AUTH_ENABLED=false`):** Intended strictly for local demonstration. Production/shared deployments require `AUTH_ENABLED=true`, strong distinct `API_KEY` / `APPROVER_API_KEY` / `AGENT_API_KEY` secrets managed outside version control, TLS, and an authenticated gateway/session layer (no secrets are bundled in `frontend/`).
3. **Display-Only Reviewer Name:** The `reviewer` field in approval requests is recorded as an audit display string and is not an authenticated personal identity.
4. **No Binary File Uploads to Backend:** The FastAPI backend accepts structured JSON and an opaque `document_ref` string; it does not upload or download PDF/image files.
5. **No Payment Execution (`payment_authorized = false`):** Approval or rejection updates workflow review status only; no payment or funds transfer occurs.
6. **Hybrid Mock + Live Frontend Modules:** Overview KPIs, Simulated Upload Dropzone, Phase 2 Invoice Ledger, Exceptions, Fraud & Risk, Audit Trail, and Phase 5 Simulated Approvals continue using local mock datasets alongside the live Phase 7 backend panels.
7. **SQLite Local Persistence:** Default single-file SQLite database (`uc77.db`) is configured for local demo use; shared deployments should migrate to PostgreSQL (`DATABASE_URL=postgresql+psycopg://...`) with schema migrations.

---

## 14. Troubleshooting Guide

| Issue | Likely Cause & Resolution |
|---|---|
| **Network Connection Error / CORS blocked in browser** | Ensure FastAPI is running on `http://127.0.0.1:8001` and `UC77-Member1-Backend\.env` has `CORS_ORIGINS=["http://localhost:5175"]`. Restart Uvicorn after editing `.env`. Open the app via `http://localhost:5175` (not `127.0.0.1:5175`). |
| **`npm run dev` fails with port `5175` in use** | `vite.config.ts` sets `strictPort: true`. Stop the conflicting process on port `5175` before starting Vite. |
| **`ModuleNotFoundError: No module named 'sqlalchemy'` when running pytest/uvicorn** | Run commands using the backend virtualenv Python (`.\.venv\Scripts\python.exe -m ...`) instead of global `python`. |
| **HTTP `422` on invoice submit** | Check that `amount` is a positive decimal string with at most `2` decimal places (e.g. `12500.00`), `currency` / `po_currency` are uppercase `3`-letter ISO codes (e.g. `INR`), and `reason` on approvals is `3–2000` characters. |
| **HTTP `409` on Start Analysis or Approve/Reject** | A workflow can only be analyzed once while `submitted`, and can only be approved/rejected while `held` or `pending_approval`. Refresh status/queue or submit a new case. |
| **Analysis timeout (`75000 ms`)** | Wait for the UI's automatic status check (`Refresh Workflow Status` / `GET /api/v1/workflows/{id}`) to see whether the workflow finished or is still `running` before taking further action. |
