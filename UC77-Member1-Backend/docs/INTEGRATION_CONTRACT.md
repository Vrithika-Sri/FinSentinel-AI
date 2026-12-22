# UC77 integration contract, version 1.0

Member 1 owns orchestration, API, state, audit history, adapter validation and critical safety gates. Members 2–5 own extraction and domain analysis. Member 6 consumes the REST API and presents human decisions. Mock mode is deterministic simulation and performs no OCR, ML, RAG or LLM inference.

## Transport and configuration

Set `INTEGRATION_MODE=http`. Each configured service URL is the complete POST endpoint, including its path. Requests have `Content-Type: application/json`, `X-Correlation-ID`, and optional `X-API-Key` from `AGENT_API_KEY`. Use private network or HTTPS endpoints for deployment. Service URLs are administrator configuration, never user document fields. Redirects are not followed. An invalid contract, non-2xx response, response over 1 MB, wrong agent/correlation identity or timeout fails the workflow closed. No automatic retries occur, avoiding accidental side effects. Analysis services must be side-effect free and must not execute payments.

| Member | Expected `agent` | Environment URL | Responsibility |
|---|---|---|---|
| 2 | `document` | `DOCUMENT_SERVICE_URL` | Extract structured fields from opaque document reference |
| 3 | `reconciliation` | `RECONCILIATION_SERVICE_URL` | Compare invoice, PO and financial records |
| 4 | `fraud` | `FRAUD_SERVICE_URL` | Assess duplicate and risk signals |
| 5 | `policy` | `POLICY_SERVICE_URL` | Policy findings and explainable advisory recommendations |
| 6 | REST consumer | Central API base URL | Status, exception reports, approval queue and decision UI |

All four agents share the generated [AgentRequest schema](schemas/AgentRequest.json) and [AgentResult schema](schemas/AgentResult.json). Schemas are authoritative; additional fields are rejected. Amounts are decimal strings, never binary floating-point calculations. Expense and high-value limits are expressed in `policy_currency`, default INR. Unsupported transaction currencies are held for manual review; no FX conversion is implied. `po_currency` defaults semantically to the invoice currency when omitted.

## Shared request example

```json
{
  "schema_version": "1.0",
  "workflow_id": "example-workflow-id",
  "correlation_id": "uc77-demo-002",
  "document": {
    "kind": "invoice",
    "invoice_number": "INV-002",
    "vendor_id": "V-001",
    "amount": "125000.00",
    "po_amount": "120000.00",
    "currency": "INR",
    "vendor_risk": "unknown",
    "payment_details_changed": false
  },
  "duplicate": false,
  "findings": [],
  "expense_limit": "10000",
  "high_value_limit": "1000000",
  "policy_currency": "INR"
}
```

Member 2 is called only when required structured fields are missing and a `document_ref` exists. The reference is an opaque identifier such as `storage:documents/123`; this backend does not upload or download files. Member 2 must resolve references within its authorized storage boundary. Submit structured fields for the local demo. Supplied structured fields take precedence over extraction; extracted risk may increase but never lower supplied risk. All extracted fields are validated with the same `Document` model.

Member 3 receives the document and prior findings. Member 4 additionally receives the persisted duplicate signal. Member 5 receives all prior findings. Every response must echo the request correlation ID and exact agent name, with `mode=service` for HTTP services. The submitted currency defaults to INR and is preserved during extraction; an extracted currency disagreement creates a high-severity hold so values are never silently relabeled.

## Response examples

Member 2 response (to an incomplete invoice with a reference):

```json
{
  "schema_version": "1.0", "correlation_id": "uc77-demo-002",
  "agent": "document", "mode": "service", "findings": [],
  "extracted_document": {
    "kind": "invoice", "invoice_number": "INV-002", "vendor_id": "V-001",
    "amount": "125000.00", "po_amount": "120000.00", "currency": "INR"
  },
  "recommendation": "Fields extracted; validate against source document."
}
```

Member 3 response:

```json
{
  "schema_version": "1.0", "correlation_id": "uc77-demo-002",
  "agent": "reconciliation", "mode": "service",
  "findings": [{"code": "PO_MISMATCH", "severity": "warning", "source": "reconciliation", "message": "Invoice minus PO = 5000.00 INR."}],
  "recommendation": "Request corrected invoice or approved PO amendment."
}
```

Member 4 response:

```json
{
  "schema_version": "1.0", "correlation_id": "uc77-demo-002",
  "agent": "fraud", "mode": "service",
  "findings": [{"code": "SUSPICIOUS_VENDOR", "severity": "high", "source": "fraud", "message": "Vendor risk signals require investigation."}],
  "recommendation": "Hold for authorized investigation."
}
```

Member 5 response:

```json
{
  "schema_version": "1.0", "correlation_id": "uc77-demo-002",
  "agent": "policy", "mode": "service", "findings": [],
  "recommendation": "Finance reviewer should inspect the reconciliation exception."
}
```

Use severity `info`, `warning` or `high`. Warning findings route to `pending_approval`; high findings route to `held`. Missing mandatory data takes precedence and routes to `correction_required`, skipping financial/fraud/policy stages. Failed integrations result in `failed`, never `validated`. Free-text recommendations never change final status. The orchestrator independently guards duplicates, supplied risk/payment changes, high value, unsupported currencies, PO mismatches and expense limits. Duplicate identity is case-insensitive `(vendor_id, invoice_number)` and reserved atomically at analysis time, including extracted invoices. It is deliberately conservative: rejected or failed analyses retain reservations. A fresh submission with the same identity will require review.

## Member 6 API

Base path `/api/v1`. Send `X-API-Key` when authentication is enabled. Only the approver credential can record decisions. `reviewer` is a declared display identity, not an authenticated personal identity; a production OIDC layer should supply an immutable subject claim.

| Method | Path | Success | Purpose |
|---|---|---|---|
| POST | `/documents` | 201 | Submit invoice or expense; creates workflow |
| POST | `/workflows/{id}/analyze` | 200 | Run bounded asynchronous analysis within request |
| GET | `/workflows?status=held&limit=50&offset=0` | 200 | Filtered dashboard history, newest first, with total count |
| GET | `/workflows/{id}` | 200 | Persisted status, document, results and audit trace |
| GET | `/workflows/{id}/report` | 200 | Same complete exception report |
| GET | `/approvals?limit=50&offset=0` | 200 | Pending and held cases, stable ordering |
| POST | `/approvals/{id}` | 200 | Atomic approve/reject decision |
| GET | `/health` | 200 | Database readiness and operating mode |

Submit request:

```json
{"kind":"invoice","invoice_number":"INV-002","vendor_id":"V-001","amount":"125000.00","po_amount":"120000.00","currency":"INR"}
```

Submission response has `status=submitted`, empty findings/results and a generated UUID. Use its `id` to start analysis. See [demo_results.json](../sample_data/demo_results.json) for complete, actually executed responses for all six scenarios, including generated IDs and ordered audit events. [WorkflowView](schemas/WorkflowView.json) defines the response for both submission and analysis.

Approval request:

```json
{"decision":"approve","reviewer":"finance-lead","reason":"PO amendment independently verified"}
```

Response status becomes `approved` or `rejected`; `payment_authorized` remains `false`. Only `held` and `pending_approval` accept a decision. A repeated analysis or decision returns 409. Unknown IDs return 404, invalid input 422, missing user credential 401, and insufficient approval role 403. A completed analysis request returning `status=failed` is HTTP 200: execution failed as a domain outcome, and details are in the report/audit. Human approval is a database transition outside the LangGraph execution; it does not resume a suspended graph or execute a payment.

Workflow listing returns `{items,total,limit,offset}`. `items` uses [WorkflowSummary](schemas/WorkflowSummary.json), omitting findings, agent responses and audit trails to keep dashboard requests small. Omit `status` to include every status; allowed values come from the OpenAPI enum. The list is sorted by creation time descending, then ID descending. Pagination is offset-based; refresh the first page when cases change. The existing `/approvals` response remains an array for compatibility.

All response timestamps are UTC with an explicit offset. Configure exact frontend origins using `CORS_ORIGINS` (JSON list); the default empty list enables no cross-origin access. Allowed browser request headers are `Content-Type`, `X-API-Key` and `X-Correlation-ID`. `X-Correlation-ID` is exposed on responses. CORS does not replace credential validation. See [frontend handoff](FRONTEND_HANDOFF.md) for the request/poll/decision sequence.

On agent failure, the audit trail contains `agent_failed` with `agent` and `error_type`, followed by workflow `failed`. Provider error bodies and credentials are not returned. Previously completed agent results remain in the report.

## Versioning and handoff

Maintain schema version 1.0 across agents. Make breaking changes in a coordinated new contract version. Run `python -m scripts.export_schemas` after model changes and review the generated differences. Run `pytest` before handing off. Member teams should add their service-specific tests; no live teammate integration has been verified by this scaffold.
