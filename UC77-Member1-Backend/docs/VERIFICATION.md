# Verification — November 30, 2026

Executed in this Windows workspace using a workspace-local Python 3.11.9 runtime. No Python installation was present initially. The runtime and pip dependencies live under ignored `.tools/`; application source has no dependency on that path.

## Completed checks

- Baseline rerun before changes: **44 tests passed**. Confirmed browser preflight returned 405, general workflow listing returned 404, and SQLite response timestamps lacked a timezone offset.
- Updated `python -m pytest -q`: **59 tests passed** on Windows (29.63 seconds). Includes the original coverage plus configured/denied CORS, frontend role/decision flow, workflow pagination/filtering, UTC timestamps, HTTP graph coordination for all six scenarios, successful document extraction and fail-closed behavior at every agent boundary.
- `python -m scripts.demo`: all six expected outcomes confirmed using an isolated temporary SQLite database. Actual reports were written to `sample_data/demo_results.json`. The PO mismatch report includes `5000.00 INR`.
- `python -m scripts.export_schemas`: exported current Pydantic contract schemas and FastAPI OpenAPI document into `docs/schemas/`.
- `python -m scripts.smoke_http --base-url http://127.0.0.1:8001 --origin http://localhost:5173`: passed against a fresh Uvicorn process running the updated source. Verified browser preflight, database health, Swagger HTML, OpenAPI, submission, analysis, exception reporting, dashboard listing, UTC timestamps and human rejection. Port 8000 was occupied; the existing listener was preserved. Smoke cases were recorded as rejected verification cases in the local database.
- `python -m pip check`: no broken requirements found.
- `docker build -t uc77-member1:verified-20261130 .`: **passed**, using the existing Dockerfile. Docker Desktop daemon version 29.1.3 was accessible outside the filesystem sandbox; the initial permission error did not establish daemon unavailability.
- Ran the built container bound to loopback port 18000 with the frontend origin configured. The same live HTTP smoke passed. Docker inspection reported `appuser healthy`; dependency checks passed inside the image.
- Ran the full test suite inside that Linux image, mounting only tests, sample data and pytest configuration read-only: **59 tests passed** (32.45 seconds). The disposable smoke container was stopped after verification; the built image remains available locally. No application was published or deployed to an external host.

`requirements-lock.txt` captures exact installed versions for the verified Windows environment. Mock adapter results are explicitly tagged; no OCR/ML/RAG output is represented as real inference.

## Not verified

- PostgreSQL runtime: database models use portable SQLAlchemy types, but tests ran against SQLite.
- Live services from Members 2–5 and the Member 6 UI: not provided. HTTP adapter behavior was tested using controlled `httpx.MockTransport` responses; this does not establish a live teammate integration.
- Production throughput, hard-crash resume, per-person OIDC authentication, tamper-proof audit storage or automated migrations. These are documented deployment extensions, not delivered capabilities.

One early workflow deadline test assumed a stage would finish within 40 milliseconds on this host. It was corrected to complete reconciliation immediately and deliberately block the fraud stage, verifying the total deadline and retained partial results without relying on that narrow scheduling window.
