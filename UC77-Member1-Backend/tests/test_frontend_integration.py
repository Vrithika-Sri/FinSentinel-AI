from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from tests.conftest import submit_analyze


def test_frontend_can_submit_analyze_report_and_decide(settings, invoice):
    settings.cors_origins = ['http://localhost:5173']
    settings.auth_enabled = True
    settings.api_key = 'submitter-test-credential-123456'
    settings.approver_api_key = 'approver-test-credential-1234567'
    origin = {'Origin': settings.cors_origins[0]}
    with TestClient(create_app(settings)) as client:
        preflight = client.options('/api/v1/documents', headers={**origin,
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type,x-api-key,x-correlation-id'})
        assert preflight.status_code == 200
        assert preflight.headers['access-control-allow-origin'] == settings.cors_origins[0]
        client.headers.update({**origin, 'X-API-Key': settings.api_key, 'X-Correlation-ID': 'frontend-demo'})
        item = submit_analyze(client, invoice)
        listing = client.get('/api/v1/workflows?status=pending_approval')
        assert listing.status_code == 200
        assert listing.json()['total'] == 1
        assert listing.json()['items'][0]['id'] == item['id']
        assert 'X-Correlation-ID' in listing.headers['access-control-expose-headers']
        assert listing.headers['X-Correlation-ID'] == 'frontend-demo'
        report = client.get(f"/api/v1/workflows/{item['id']}/report").json()
        assert report['findings'] == item['findings']
        assert all(r['mode'] == 'mock' for r in report['results'].values())
        decision = {'decision': 'approve', 'reviewer': 'frontend-demo', 'reason': 'Verified PO amendment'}
        assert client.post(f"/api/v1/approvals/{item['id']}", json=decision).status_code == 403
        client.headers['X-API-Key'] = settings.approver_api_key
        approved = client.post(f"/api/v1/approvals/{item['id']}", json=decision)
        assert approved.json()['status'] == 'approved'
        assert approved.json()['payment_authorized'] is False
        assert client.get('/api/v1/workflows?status=approved').json()['total'] == 1
        assert client.get('/api/v1/approvals').json() == []


def test_disallowed_origin_preflight(settings):
    settings.cors_origins = ['http://localhost:5173']
    with TestClient(create_app(settings)) as client:
        response = client.options('/api/v1/documents', headers={
            'Origin': 'https://unconfigured.example', 'Access-Control-Request-Method': 'POST'})
        assert response.status_code == 400
        assert 'access-control-allow-origin' not in response.headers


@pytest.mark.parametrize('origin', ['*', 'null', 'http://localhost:5173/path',
                                     'https://user:pass@example.com', 'ftp://example.com'])
def test_invalid_cors_configuration(origin):
    with pytest.raises(ValueError):
        Settings(_env_file=None, cors_origins=[origin])


def test_listing_pagination_filters_and_auth(client, invoice, settings):
    first = client.post('/api/v1/documents', json=invoice).json()
    analyzed = submit_analyze(client, {**invoice, 'invoice_number': 'INV-2'})
    newest = client.get('/api/v1/workflows?limit=1').json()
    assert newest['total'] == 2
    assert newest['limit'] == 1 and newest['offset'] == 0
    assert newest['items'][0]['id'] == analyzed['id']
    assert 'audit' not in newest['items'][0] and 'results' not in newest['items'][0]
    assert client.get('/api/v1/workflows?limit=1&offset=1').json()['items'][0]['id'] == first['id']
    assert client.get('/api/v1/workflows?offset=100').json()['items'] == []
    assert client.get('/api/v1/workflows?status=submitted').json()['total'] == 1
    assert client.get('/api/v1/workflows?status=approved').json()['total'] == 0
    for query in ['status=not_a_status', 'limit=0', 'limit=201', 'offset=-1']:
        assert client.get('/api/v1/workflows?' + query).status_code == 422
    settings.auth_enabled = True
    settings.api_key = 'valid-user-credential-123456789'
    settings.approver_api_key = 'valid-approver-credential-123456'
    assert client.get('/api/v1/workflows').status_code == 401


def test_all_response_timestamps_have_utc_offset(client, invoice):
    item = submit_analyze(client, invoice)
    dates = [item['created_at'], item['updated_at'], *[a['created_at'] for a in item['audit']]]
    summary = client.get('/api/v1/workflows').json()['items'][0]
    dates.extend([summary['created_at'], summary['updated_at']])
    for value in dates:
        assert datetime.fromisoformat(value.replace('Z', '+00:00')).utcoffset() == timedelta(0)
