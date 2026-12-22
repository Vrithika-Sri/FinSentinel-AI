import asyncio
import json

import httpx
import pytest

from app.integrations.adapters import HttpAdapter, IntegrationError
from app.models.contracts import AgentRequest, Document


@pytest.fixture
def agent_request():
    return AgentRequest(workflow_id='workflow-1', correlation_id='correlation-1',
                        document=Document(kind='expense', employee_id='E1', amount='100'),
                        expense_limit='10000', high_value_limit='1000000')


@pytest.mark.parametrize('variant', ['valid', 'wrong_agent', 'wrong_correlation', 'bad_json',
                                     'extra_field', 'error', 'timeout', 'mock', 'oversized', 'redirect'])
async def test_http_boundary(settings, agent_request, monkeypatch, variant):
    real_client = httpx.AsyncClient
    settings.agent_api_key = 'outbound-secret'

    async def handle(request):
        assert request.headers['X-Correlation-ID'] == agent_request.correlation_id
        assert request.headers['X-API-Key'] == settings.agent_api_key
        assert json.loads(request.content)['schema_version'] == '1.0'
        if variant == 'timeout':
            raise httpx.ReadTimeout('private internal endpoint', request=request)
        if variant == 'error':
            return httpx.Response(503, text='secret details')
        if variant == 'redirect':
            return httpx.Response(302, headers={'Location': 'http://other-host/analyze'})
        if variant == 'bad_json':
            return httpx.Response(200, text='not JSON')
        if variant == 'oversized':
            return httpx.Response(200, content=b' ' * 1_000_001)
        body = {'agent': 'policy', 'correlation_id': agent_request.correlation_id, 'mode': 'service', 'findings': []}
        if variant == 'wrong_agent':
            body['agent'] = 'fraud'
        if variant == 'wrong_correlation':
            body['correlation_id'] = 'other'
        if variant == 'extra_field':
            body['payment_authorized'] = True
        if variant == 'mock':
            body['mode'] = 'mock'
        return httpx.Response(200, json=body)

    monkeypatch.setattr(httpx, 'AsyncClient', lambda **kwargs: real_client(
        transport=httpx.MockTransport(handle), **kwargs))
    adapter = HttpAdapter(settings)
    if variant == 'valid':
        assert (await adapter.analyze('policy', agent_request)).agent == 'policy'
    else:
        with pytest.raises(IntegrationError) as caught:
            await adapter.analyze('policy', agent_request)
        assert 'secret' not in str(caught.value)


async def test_total_workflow_timeout(settings, invoice):
    from app.main import create_app
    from app.models.contracts import AgentResult
    class Slow:
        async def analyze(self, name, request):
            if name == 'fraud':
                await asyncio.sleep(2)
            return AgentResult(agent=name, mode='service', correlation_id=request.correlation_id)
    settings.workflow_timeout_seconds = 0.5
    settings.agent_timeout_seconds = 3
    app = create_app(settings, Slow())
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test') as client:
            item = (await client.post('/api/v1/documents', json=invoice)).json()
            result = (await client.post(f"/api/v1/workflows/{item['id']}/analyze")).json()
            assert result['status'] == 'failed'
            assert 'reconciliation' in result['results']
