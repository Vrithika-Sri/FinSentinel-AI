from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select, update

from app.core.security import require_approver, require_user
from app.database.store import Audit, Workflow, now
from app.models.contracts import ApprovalRequest, WorkflowView

router = APIRouter(prefix='/approvals', tags=['approvals'])


@router.get('', response_model=list[WorkflowView], dependencies=[Depends(require_user)])
def pending(request: Request, limit: int = Query(default=50, ge=1, le=200), offset: int = Query(default=0, ge=0)):
    store = request.app.state.store
    with store.sessions() as session:
        ids = list(session.scalars(select(Workflow.id).where(Workflow.status.in_(['held', 'pending_approval']))
                                  .order_by(Workflow.created_at, Workflow.id).offset(offset).limit(limit)))
    return [store.view(workflow_id) for workflow_id in ids]


@router.post('/{workflow_id}', response_model=WorkflowView, dependencies=[Depends(require_approver)])
def record(workflow_id: str, decision: ApprovalRequest, request: Request):
    store = request.app.state.store
    target = 'approved' if decision.decision == 'approve' else 'rejected'
    with store.sessions.begin() as session:
        result = session.execute(update(Workflow).where(Workflow.id == workflow_id,
            Workflow.status.in_(['held', 'pending_approval'])).values(status=target,
            reason=decision.reason, updated_at=now()))
        if not result.rowcount:
            if session.get(Workflow, workflow_id) is None:
                raise HTTPException(404, 'Workflow not found')
            raise HTTPException(409, 'Workflow is not awaiting a decision')
        session.add(Audit(workflow_id=workflow_id, event=target, details={
            **decision.model_dump(), 'principal_role': 'approver' if request.app.state.settings.auth_enabled else 'local_demo',
            'payment_authorized': False}))
    return store.view(workflow_id)
