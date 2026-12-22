import asyncio
from concurrent.futures import ThreadPoolExecutor

import httpx
from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import submit_analyze


async def test_concurrent_start_is_claimed_once(settings, invoice):
    app = create_app(settings)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test') as client:
            item = (await client.post('/api/v1/documents', json=invoice)).json()
            responses = await asyncio.gather(*[
                client.post(f"/api/v1/workflows/{item['id']}/analyze") for _ in range(2)])
            assert sorted(r.status_code for r in responses) == [200, 409]


def test_concurrent_approvals_only_one_wins(settings, invoice):
    with TestClient(create_app(settings)) as client:
        item = submit_analyze(client, invoice)
        body = {'decision': 'approve', 'reason': 'Variance confirmed', 'reviewer': 'lead'}
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: client.post(f"/api/v1/approvals/{item['id']}", json=body), range(2)))
        assert sorted(r.status_code for r in results) == [200, 409]
        audit = client.get(f"/api/v1/workflows/{item['id']}").json()['audit']
        assert sum(a['event'] == 'approved' for a in audit) == 1


def test_concurrent_duplicate_reservation(settings, invoice):
    invoice['amount'] = invoice['po_amount']
    with TestClient(create_app(settings)) as client:
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: submit_analyze(client, invoice), range(2)))
        assert sorted(r['status'] for r in results) == ['held', 'validated']
