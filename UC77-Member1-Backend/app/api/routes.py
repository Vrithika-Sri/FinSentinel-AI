from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import text

from app.core.security import require_user
from app.database.store import Audit, Workflow
from app.models.contracts import Document, Status, WorkflowPage, WorkflowView

router = APIRouter()


@router.get('/health', tags=['health'])
def health(request: Request):
    try:
        with request.app.state.store.engine.connect() as conn:
            conn.execute(text('SELECT 1'))
    except Exception:
        raise HTTPException(503, 'Database unavailable')
    return {'status': 'ok', 'integration_mode': request.app.state.settings.integration_mode,
            'authentication_enabled': request.app.state.settings.auth_enabled}


@router.post('/documents', response_model=WorkflowView, status_code=201,
             dependencies=[Depends(require_user)], tags=['workflows'])
def submit(document: Document, request: Request):
    store = request.app.state.store
    with store.sessions.begin() as session:
        workflow = Workflow(document=document.model_dump(mode='json'), correlation_id=request.state.correlation_id)
        session.add(workflow)
        session.flush()
        session.add(Audit(workflow_id=workflow.id, event='submitted', details={'kind': document.kind}))
    return store.view(workflow.id)


@router.post('/workflows/{workflow_id}/analyze', response_model=WorkflowView,
             dependencies=[Depends(require_user)], tags=['workflows'])
async def analyze(workflow_id: str, request: Request):
    """Runs asynchronously within this HTTP request; bounded by workflow timeout."""
    return await request.app.state.service.analyze(workflow_id)


@router.get('/workflows', response_model=WorkflowPage,
            dependencies=[Depends(require_user)], tags=['workflows'])
def list_workflows(request: Request, status: Status | None = None,
                   limit: int = Query(default=50, ge=1, le=200), offset: int = Query(default=0, ge=0)):
    """Newest-first dashboard history; fetch individual reports for full agent/audit details."""
    return request.app.state.store.list_workflows(status=status, limit=limit, offset=offset)


@router.get('/workflows/{workflow_id}', response_model=WorkflowView,
            dependencies=[Depends(require_user)], tags=['workflows'])
def status(workflow_id: str, request: Request):
    item = request.app.state.store.view(workflow_id)
    if item is None:
        raise HTTPException(404, 'Workflow not found')
    return item


@router.get('/workflows/{workflow_id}/report', response_model=WorkflowView,
            dependencies=[Depends(require_user)], tags=['workflows'])
def report(workflow_id: str, request: Request):
    return status(workflow_id, request)
