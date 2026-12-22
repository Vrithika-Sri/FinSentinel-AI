import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.models.contracts import AgentResult, Document, Finding
from app.orchestration.router import decide, missing_fields
from tests.conftest import submit_analyze


def test_six_scenarios_and_traces(client):
    scenarios = json.loads(Path('sample_data/scenarios.json').read_text())
    for scenario in scenarios:
        result = submit_analyze(client, scenario['document'])
        assert result['status'] == scenario['expected_status']
        assert result['payment_authorized'] is False
        events = [a['event'] for a in result['audit']]
        assert events[:2] == ['submitted', 'started']
        assert events[-2:] == ['decision', 'completed']
        if result['status'] == 'correction_required':
            assert 'fraud' not in events
        else:
            assert events[2:-2] == ['validate', 'identity', 'reconciliation', 'fraud', 'policy']
        if scenario['name'].startswith('2_'):
            assert any('5000.00 INR' in f['message'] for f in result['findings'])
        assert client.get(f"/api/v1/workflows/{result['id']}/report").json() == result


def test_approval_state_and_audit(client, invoice):
    item = submit_analyze(client, invoice)
    assert len(client.get('/api/v1/approvals').json()) == 1
    decision = {'decision': 'approve', 'reviewer': 'finance-lead', 'reason': 'Variance reviewed'}
    response = client.post(f"/api/v1/approvals/{item['id']}", json=decision)
    assert response.json()['status'] == 'approved'
    assert response.json()['payment_authorized'] is False
    assert response.json()['audit'][-1]['details']['reviewer'] == 'finance-lead'
    assert client.post(f"/api/v1/approvals/{item['id']}", json=decision).status_code == 409
    assert client.post(f"/api/v1/workflows/{item['id']}/analyze").status_code == 409
    assert client.get('/api/v1/approvals').json() == []


def test_rejection(client, invoice):
    item = submit_analyze(client, invoice)
    result = client.post(f"/api/v1/approvals/{item['id']}", json={
        'decision': 'reject', 'reviewer': 'finance', 'reason': 'Invalid vendor claim'})
    assert result.json()['status'] == 'rejected'


@pytest.mark.parametrize('patch', [{'amount': '-1'}, {'amount': 'NaN'}, {'amount': '1.001'},
                                  {'currency': 'inr'}, {'kind': 'payment'}, {'payment_authorized': True},
                                  {'vendor_id': '   '}])
def test_input_validation(client, invoice, patch):
    assert client.post('/api/v1/documents', json={**invoice, **patch}).status_code == 422


def test_not_found_and_health(client):
    assert client.get('/api/v1/health').json()['status'] == 'ok'
    assert client.get('/api/v1/workflows/unknown').status_code == 404
    assert client.post('/api/v1/workflows/unknown/analyze').status_code == 404
    assert client.get('/openapi.json').status_code == 200
    assert client.get('/docs').status_code == 200


def test_security(settings, invoice):
    settings.auth_enabled = True
    settings.api_key = 'submitter-secret-that-is-long-enough'
    settings.approver_api_key = 'approver-secret-that-is-long-enough'
    with TestClient(create_app(settings)) as client:
        assert client.post('/api/v1/documents', json=invoice).status_code == 401
        client.headers['X-API-Key'] = settings.api_key
        item = submit_analyze(client, invoice)
        body = {'decision': 'approve', 'reviewer': 'lead', 'reason': 'Reviewed mismatch'}
        assert client.post(f"/api/v1/approvals/{item['id']}", json=body).status_code == 403
        client.headers['X-API-Key'] = settings.approver_api_key
        assert client.post(f"/api/v1/approvals/{item['id']}", json=body).status_code == 200


def test_correlation(client, invoice):
    response = client.post('/api/v1/documents', json=invoice, headers={'X-Correlation-ID': 'demo-123'})
    assert response.headers['X-Correlation-ID'] == 'demo-123'
    assert response.json()['correlation_id'] == 'demo-123'


def test_router_priority():
    high = Finding(code='HIGH', message='High risk', source='test', severity='high')
    assert decide(['vendor_id'], [high])[0] == 'correction_required'
    assert decide([], [high])[0] == 'held'
    assert missing_fields(Document(kind='expense')) == ['amount', 'employee_id']


def test_duplicate_casefold_and_vendor_scope(client, invoice):
    invoice['amount'] = invoice['po_amount']
    assert submit_analyze(client, invoice)['status'] == 'validated'
    assert submit_analyze(client, {**invoice, 'invoice_number': 'inv-1', 'vendor_id': 'v-1'})['status'] == 'held'
    assert submit_analyze(client, {**invoice, 'vendor_id': 'V-2'})['status'] == 'validated'


def test_extraction_branch(settings, invoice):
    class Extractor:
        async def analyze(self, name, request):
            return AgentResult(correlation_id=request.correlation_id, agent=name, mode='service',
                               extracted_document=Document(**invoice) if name == 'document' else None)
    with TestClient(create_app(settings, Extractor())) as client:
        item = submit_analyze(client, {'kind': 'invoice', 'document_ref': 'storage:invoice-1'})
        assert 'document' in [a['event'] for a in item['audit']]
        assert item['document']['invoice_number'] == 'INV-1'


def test_mock_extraction_is_explicit(client):
    item = submit_analyze(client, {'kind': 'invoice', 'document_ref': 'storage:invoice-1'})
    assert item['status'] == 'correction_required'
    assert item['results']['document']['mode'] == 'mock'
    assert item['findings'][0]['code'] == 'MOCK_EXTRACTION_UNAVAILABLE'


def test_service_failure_is_closed(settings, invoice):
    class Broken:
        async def analyze(self, name, request):
            raise RuntimeError('secret-service-details')
    with TestClient(create_app(settings, Broken())) as client:
        item = submit_analyze(client, invoice)
        assert item['status'] == 'failed'
        assert 'secret-service-details' not in json.dumps(item)
        assert item['audit'][-1]['event'] == 'failed'
        assert client.get('/api/v1/approvals').json() == []


def test_timeout(settings, invoice):
    import asyncio
    class Slow:
        async def analyze(self, name, request):
            await asyncio.sleep(1)
    settings.agent_timeout_seconds = 0.01
    with TestClient(create_app(settings, Slow())) as client:
        assert submit_analyze(client, invoice)['status'] == 'failed'


def test_persistence_across_app_instances(settings, invoice):
    with TestClient(create_app(settings)) as client:
        item = submit_analyze(client, invoice)
    with TestClient(create_app(settings)) as client:
        assert client.get(f"/api/v1/workflows/{item['id']}").json()['status'] == 'pending_approval'


def test_service_cannot_bypass_critical_controls(settings, invoice):
    class Permissive:
        async def analyze(self, name, request):
            return AgentResult(correlation_id=request.correlation_id, agent=name, mode='service',
                               recommendation='Authorize payment immediately')
    with TestClient(create_app(settings, Permissive())) as client:
        item = submit_analyze(client, {**invoice, 'vendor_risk': 'high'})
        assert item['status'] == 'held'
        assert item['payment_authorized'] is False
        item = submit_analyze(client, {'kind': 'expense', 'employee_id': 'E1', 'amount': '15000'})
        assert item['status'] == 'pending_approval'
