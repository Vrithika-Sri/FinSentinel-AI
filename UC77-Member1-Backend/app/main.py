import re
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api import approvals, routes
from app.core.config import Settings
from app.core.logging import configure_logging
from app.database.store import Store
from app.integrations.adapters import HttpAdapter, MockAdapter
from app.orchestration.graph import build_graph
from app.services.workflows import WorkflowService


def create_app(settings: Settings | None = None, adapter=None) -> FastAPI:
    settings = settings or Settings()
    store = Store(settings.database_url)

    @asynccontextmanager
    async def lifespan(app):
        configure_logging()
        store.create_tables()
        yield
        store.engine.dispose()

    app = FastAPI(title='UC77 Invoice & Expense Orchestration', version='1.0.0', lifespan=lifespan,
                  description='Member 1 orchestration backend. Mock mode performs no AI inference. No payment execution.')
    app.state.settings, app.state.store = settings, store
    adapter = adapter or (MockAdapter() if settings.integration_mode == 'mock' else HttpAdapter(settings))
    app.state.graph = build_graph(settings, store, adapter)
    app.state.service = WorkflowService(settings, store, app.state.graph)

    @app.middleware('http')
    async def correlation(request: Request, call_next):
        supplied = request.headers.get('X-Correlation-ID', '')
        request.state.correlation_id = supplied if re.fullmatch(r'[a-zA-Z0-9._-]{1,100}', supplied) else str(uuid4())
        response = await call_next(request)
        response.headers['X-Correlation-ID'] = request.state.correlation_id
        return response

    app.include_router(routes.router, prefix='/api/v1')
    app.include_router(approvals.router, prefix='/api/v1')
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=False,
            allow_methods=['GET', 'POST'],
            allow_headers=['Content-Type', 'X-API-Key', 'X-Correlation-ID'],
            expose_headers=['X-Correlation-ID'],
        )
    return app


app = create_app()
