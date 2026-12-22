import asyncio
import logging

from fastapi import HTTPException
from sqlalchemy import update

from app.database.store import Audit, Workflow, now
from app.models.contracts import Document

logger = logging.getLogger('uc77.workflow')


class WorkflowService:
    def __init__(self, settings, store, graph):
        self.settings, self.store, self.graph = settings, store, graph

    async def analyze(self, workflow_id: str):
        with self.store.sessions.begin() as session:
            claimed = session.execute(update(Workflow).where(Workflow.id == workflow_id,
                Workflow.status == 'submitted').values(status='running', reason='Analysis running', updated_at=now())).rowcount
            if not claimed:
                if session.get(Workflow, workflow_id) is None:
                    raise HTTPException(404, 'Workflow not found')
                raise HTTPException(409, 'Workflow already started; submit a new revision to reanalyze')
            session.add(Audit(workflow_id=workflow_id, event='started', details={}))
        item = self.store.view(workflow_id)
        state = dict(workflow_id=workflow_id, correlation_id=item['correlation_id'],
                     document=Document.model_validate(item['document']), duplicate=False,
                     findings=[], results={}, missing=[], status='running', reason='Analysis running')
        try:
            async with asyncio.timeout(self.settings.workflow_timeout_seconds):
                async for patch in self.graph.astream(state, stream_mode='updates'):
                    for delta in patch.values():
                        state.update(delta)
                    # Persist intermediate results, permitting status polling and failure investigation.
                    self.persist(workflow_id, state, final=False)
            self.persist(workflow_id, state, final=True)
            logger.info('workflow_finished', extra={'workflow_id': workflow_id,
                        'correlation_id': item['correlation_id'], 'status': state['status']})
        except (Exception, asyncio.CancelledError) as exc:
            # Fail closed, including client/server cancellation. Public errors contain no secrets.
            with self.store.sessions.begin() as session:
                session.execute(update(Workflow).where(Workflow.id == workflow_id).values(
                    status='failed', reason='Analysis failed; operator investigation required.', updated_at=now()))
                session.add(Audit(workflow_id=workflow_id, event='failed', details={'error_type': type(exc).__name__}))
            logger.error('workflow_failed', extra={'workflow_id': workflow_id,
                         'correlation_id': item['correlation_id'], 'error_type': type(exc).__name__})
            if isinstance(exc, asyncio.CancelledError):
                raise
        return self.store.view(workflow_id)

    def persist(self, workflow_id, state, final):
        with self.store.sessions.begin() as session:
            session.execute(update(Workflow).where(Workflow.id == workflow_id).values(
                document=state['document'].model_dump(mode='json'),
                findings=[f.model_dump(mode='json') for f in state['findings']],
                results={k: v.model_dump(mode='json') for k, v in state['results'].items()},
                status=state['status'] if final else 'running', reason=state['reason'], updated_at=now()))
            if final:
                session.add(Audit(workflow_id=workflow_id, event='completed', details={'status': state['status']}))
