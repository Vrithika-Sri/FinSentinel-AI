import asyncio

from langgraph.graph import END, START, StateGraph
from sqlalchemy.exc import IntegrityError

from app.database.store import InvoiceIdentity
from app.integrations.adapters import invoke
from app.models.contracts import AgentRequest, Finding
from app.orchestration.router import decide, missing_fields
from app.orchestration.state import WorkflowState


def build_graph(settings, store, adapter):
    """Compile actual LangGraph nodes; teammates' business analysis stays in adapters."""
    def audit(state, node, details=None):
        store.audit(state['workflow_id'], node, details or {})

    async def call(state, name):
        req = AgentRequest(workflow_id=state['workflow_id'], correlation_id=state['correlation_id'],
                           document=state['document'], duplicate=state['duplicate'],
                           findings=state['findings'], expense_limit=settings.expense_limit,
                           high_value_limit=settings.high_value_limit, policy_currency=settings.policy_currency)
        try:
            result = await invoke(adapter, name, req, settings.agent_timeout_seconds)
        except (Exception, asyncio.CancelledError) as exc:
            audit(state, 'agent_failed', {'agent': name, 'error_type': type(exc).__name__})
            raise
        audit(state, name, {'mode': result.mode, 'finding_codes': [f.code for f in result.findings]})
        return result

    async def document(state):
        result = await call(state, 'document')
        doc = result.extracted_document or state['document']
        findings = state['findings'] + result.findings
        # Extraction cannot change document type or supplied trusted structured values.
        if result.extracted_document:
            original = state['document'].model_dump()
            extracted = doc.model_dump()
            if doc.currency != state['document'].currency:
                findings.append(Finding(code='EXTRACTION_CURRENCY_CONFLICT', source='orchestrator', severity='high',
                                        message='Extracted currency differs from the submitted currency; verify the source document.'))
            extracted.update({key: value for key, value in original.items()
                              if value is not None and key not in {'vendor_risk', 'payment_details_changed'}})
            extracted['vendor_risk'] = 'high' if 'high' in (doc.vendor_risk, state['document'].vendor_risk) else state['document'].vendor_risk
            extracted['payment_details_changed'] = doc.payment_details_changed or state['document'].payment_details_changed
            doc = type(doc).model_validate(extracted)
        return {'document': doc, 'results': {**state['results'], 'document': result},
                'findings': findings}

    def validate(state):
        missing = missing_fields(state['document'])
        audit(state, 'validate', {'missing': missing})
        return {'missing': missing}

    def identity(state):
        doc = state['document']
        duplicate = False
        if doc.kind == 'invoice':
            with store.sessions.begin() as session:
                key = (doc.vendor_id.casefold(), doc.invoice_number.casefold())
                existing = session.get(InvoiceIdentity, key)
                if existing:
                    duplicate = existing.workflow_id != state['workflow_id']
                else:
                    try:
                        with session.begin_nested():
                            session.add(InvoiceIdentity(vendor_id=key[0], invoice_number=key[1],
                                                        workflow_id=state['workflow_id']))
                            session.flush()
                    except IntegrityError:
                        duplicate = True
        audit(state, 'identity', {'duplicate': duplicate})
        return {'duplicate': duplicate}

    async def reconciliation(state):
        r = await call(state, 'reconciliation')
        findings = state['findings'] + r.findings
        doc = state['document']
        if doc.po_amount is not None:
            if doc.po_currency and doc.po_currency != doc.currency:
                findings.append(Finding(code='CURRENCY_GUARD', source='orchestrator',
                                        message='Invoice and PO currencies differ; manual reconciliation required.'))
            elif doc.amount != doc.po_amount:
                findings.append(Finding(code='PO_GUARD', source='orchestrator',
                                        message=f'Invoice minus PO = {doc.amount - doc.po_amount:.2f} {doc.currency}.'))
        return {'results': {**state['results'], 'reconciliation': r}, 'findings': findings}

    async def fraud(state):
        r = await call(state, 'fraud')
        findings = state['findings'] + r.findings
        if state['document'].currency != settings.policy_currency:
            findings.append(Finding(code='UNSUPPORTED_POLICY_CURRENCY', source='orchestrator', severity='high',
                                    message='No configured FX conversion; review policy and high-value limits manually.'))
        doc = state['document']
        # Critical controls cannot be overridden by service/LLM recommendations.
        if state['duplicate']:
            findings.append(Finding(code='DUPLICATE_GUARD', source='orchestrator', severity='high',
                                    message='Persisted vendor/invoice identity already exists.'))
        if doc.vendor_risk == 'high' or doc.payment_details_changed or doc.amount >= settings.high_value_limit:
            findings.append(Finding(code='RISK_GUARD', source='orchestrator', severity='high',
                                    message='High vendor risk, changed payment details or high transaction value.'))
        return {'results': {**state['results'], 'fraud': r}, 'findings': findings}

    async def policy(state):
        r = await call(state, 'policy')
        findings = state['findings'] + r.findings
        if state['document'].kind == 'expense' and state['document'].amount > settings.expense_limit:
            findings.append(Finding(code='POLICY_GUARD', source='orchestrator',
                                    message='Expense exceeds configured policy limit.'))
        return {'results': {**state['results'], 'policy': r}, 'findings': findings}

    def decision(state):
        status, reason = decide(state['missing'], state['findings'])
        audit(state, 'decision', {'status': status, 'reason': reason})
        return {'status': status, 'reason': reason}

    graph = StateGraph(WorkflowState)
    for name, node in [('document', document), ('validate', validate), ('identity', identity),
                       ('reconciliation', reconciliation), ('fraud', fraud), ('policy', policy), ('decision', decision)]:
        graph.add_node(name, node)
    graph.add_conditional_edges(START, lambda s: 'document' if s['document'].document_ref and missing_fields(s['document']) else 'validate',
                                {'document': 'document', 'validate': 'validate'})
    graph.add_edge('document', 'validate')
    graph.add_conditional_edges('validate', lambda s: 'decision' if s['missing'] else 'identity',
                                {'decision': 'decision', 'identity': 'identity'})
    for before, after in [('identity', 'reconciliation'), ('reconciliation', 'fraud'), ('fraud', 'policy'), ('policy', 'decision')]:
        graph.add_edge(before, after)
    graph.add_edge('decision', END)
    return graph.compile()
