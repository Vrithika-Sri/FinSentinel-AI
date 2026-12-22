"""Boundary simulation only: these are not implementations of teammate AI modules."""
import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.integrations.adapters import MockAdapter
from app.main import create_app
from app.models.contracts import AgentRequest, AgentResult, Document
from tests.conftest import submit_analyze


def test_six_scenarios_through_graph_http_adapter(settings, monkeypatch):
    real_async_client = httpx.AsyncClient
    settings.integration_mode = 'http'
    settings.agent_api_key = 'test-service-key'
    calls = []
    fixtures = MockAdapter()
    service_names = {getattr(settings, f'{name}_service_url'): name
                     for name in ('document', 'reconciliation', 'fraud', 'policy')}

    async def handle(request):
        name = service_names[str(request.url)]
        payload = AgentRequest.model_validate_json(request.content)
        assert request.headers['X-Correlation-ID'] == payload.correlation_id
        assert request.headers['X-API-Key'] == settings.agent_api_key
        calls.append((name, payload))
        result = await fixtures.analyze(name, payload)
        # Simulate a conforming remote service, using labeled test fixtures only.
        result.mode = 'service'
        return httpx.Response(200, json=result.model_dump(mode='json'))

    monkeypatch.setattr(httpx, 'AsyncClient', lambda **kwargs: real_async_client(
        transport=httpx.MockTransport(handle), **kwargs))
    with TestClient(create_app(settings)) as client:
        for scenario in json.loads(Path('sample_data/scenarios.json').read_text()):
            before = len(calls)
            item = submit_analyze(client, scenario['document'])
            assert item['status'] == scenario['expected_status']
            stage_calls = calls[before:]
            expected = [] if item['status'] == 'correction_required' else ['reconciliation', 'fraud', 'policy']
            assert [name for name, _ in stage_calls] == expected
            assert all(r['mode'] == 'service' for r in item['results'].values())
            assert item['payment_authorized'] is False
            if scenario['name'].startswith('2_'):
                assert any(f.code == 'PO_MISMATCH' for f in stage_calls[-1][1].findings)
            if scenario['name'].startswith('3_'):
                assert stage_calls[1][1].duplicate is True
                assert stage_calls[0][1].workflow_id == item['id']


def test_document_extraction_through_http_graph(settings, monkeypatch):
    real_async_client = httpx.AsyncClient
    settings.integration_mode = 'http'
    calls = []
    service_names = {getattr(settings, f'{name}_service_url'): name
                     for name in ('document', 'reconciliation', 'fraud', 'policy')}

    async def handle(request):
        name = service_names[str(request.url)]
        payload = AgentRequest.model_validate_json(request.content)
        calls.append(name)
        if name != 'document':
            assert payload.document.invoice_number == 'EXTRACTED-1'
            assert payload.document.amount == 100
        result = AgentResult(agent=name, mode='service', correlation_id=payload.correlation_id,
            extracted_document=Document(kind='invoice', invoice_number='EXTRACTED-1', vendor_id='V1',
                amount='100', po_amount='100') if name == 'document' else None)
        return httpx.Response(200, json=result.model_dump(mode='json'))

    monkeypatch.setattr(httpx, 'AsyncClient', lambda **kwargs: real_async_client(
        transport=httpx.MockTransport(handle), **kwargs))
    with TestClient(create_app(settings)) as client:
        item = submit_analyze(client, {'kind': 'invoice', 'document_ref': 'storage:test-fixture'})
        assert calls == ['document', 'reconciliation', 'fraud', 'policy']
        assert item['status'] == 'validated'
        assert item['results']['document']['mode'] == 'service'


@pytest.mark.parametrize('failing_stage', ['document', 'reconciliation', 'fraud', 'policy'])
def test_http_failure_identifies_stage_and_stops_graph(settings, invoice, monkeypatch, failing_stage):
    real_async_client = httpx.AsyncClient
    settings.integration_mode = 'http'
    calls = []
    service_names = {getattr(settings, f'{name}_service_url'): name
                     for name in ('document', 'reconciliation', 'fraud', 'policy')}

    async def handle(request):
        name = service_names[str(request.url)]
        calls.append(name)
        payload = AgentRequest.model_validate_json(request.content)
        if name == failing_stage:
            return httpx.Response(503, text='private-provider-debug-data')
        result = AgentResult(agent=name, mode='service', correlation_id=payload.correlation_id)
        return httpx.Response(200, json=result.model_dump(mode='json'))

    monkeypatch.setattr(httpx, 'AsyncClient', lambda **kwargs: real_async_client(
        transport=httpx.MockTransport(handle), **kwargs))
    with TestClient(create_app(settings)) as client:
        document = {'kind': 'invoice', 'document_ref': 'storage:unavailable'} if failing_stage == 'document' else invoice
        item = submit_analyze(client, document)
        assert item['status'] == 'failed'
        assert calls[-1] == failing_stage
        assert failing_stage not in item['results']
        failed = next(event for event in item['audit'] if event['event'] == 'agent_failed')
        assert failed['details'] == {'agent': failing_stage, 'error_type': 'IntegrationError'}
        assert 'private-provider-debug-data' not in json.dumps(item)
        assert client.get('/api/v1/approvals').json() == []
