# Member 1 technical contribution

## A concise explanation

“I built the UC77 orchestration backend in Python with FastAPI and LangGraph. It coordinates document extraction, reconciliation, fraud assessment and policy resolution through typed, versioned contracts. I implemented conditional graph routes for incomplete documents and deterministic safety gates for duplicates, transaction risk and policy exceptions. Results and ordered audit events are persisted with SQLAlchemy, and the dashboard can retrieve reports or record authorized human decisions. No model can authorize a payment.”

## Decisions worth explaining

- **Real graph execution:** A compiled `StateGraph` owns transitions and typed state. Missing inputs skip downstream analysis; extraction runs only when needed. Async service calls have bounded timeouts. This is multi-agent workflow orchestration, not a claim of autonomous planning or locally implemented ML models.
- **Separation of responsibilities:** A protocol and validated HTTP adapters let teammates replace mocks without changing graph control flow. Domain analysis belongs to Members 2–5. Critical deterministic guards remain in the coordinator.
- **Financial correctness:** Decimal amounts preserve two-decimal money precision. Currency disagreement is flagged; unsupported policy currency requires review rather than invented FX conversion.
- **Concurrency:** Database compare-and-set transitions prevent double-start and double-approval. A composite unique vendor/invoice identity provides conservative duplicate detection across concurrent analyses.
- **Trust boundaries:** API credentials distinguish submitter and approver roles; agent outputs are validated and recommendations cannot lower mandatory controls. Errors expose safe summaries, not response bodies or secrets.
- **Explainability:** Each completed stage records audit provenance and findings, including explicit `mock` versus `service` mode. Reports include final reasons and never claim payment authorization.
- **Honest verification:** Six runnable scenarios and behavioral tests validate the local workflow. PostgreSQL, Docker runtime deployment and teammate live services require separate verification.

## Questions to prepare for

**Why use deterministic rules with agents?** Financial controls must be predictable and auditable. Agents can extract, interpret and recommend; a deterministic coordinator enforces required data, risk holds and review gates.

**Why no LangGraph interrupt/checkpointer?** This smallest end-to-end module completes analysis and stores a durable review case. Human decisions are separate atomic database transitions. Durable graph suspension/resumption and a worker queue are an explicit next step if analysis must resume after approval or process crashes.

**Does this scale?** API/service contracts and portable models support migration, but SQLite and request-bound execution are demo choices. Production requires PostgreSQL verification, migrations, durable workers, per-user authorization, observability and measured load tests. Do not claim throughput without measurement.

**What did the other members implement?** OCR/extraction, financial analysis, fraud models, policy/RAG reasoning and dashboard UI are their responsibilities. Member 1 supplies contracts, adapters, workflow state, routing, persistence, audit, security boundaries, tests and deployment scaffolding.
