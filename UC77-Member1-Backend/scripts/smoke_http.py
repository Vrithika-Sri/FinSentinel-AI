"""Verify a running backend over HTTP; creates and rejects a verification-only case."""
import argparse
from datetime import datetime, timedelta
from uuid import uuid4

import httpx


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default='http://127.0.0.1:8000')
    parser.add_argument('--origin', help='Also verify CORS for this configured frontend origin')
    args = parser.parse_args()
    with httpx.Client(base_url=args.base_url, timeout=70, trust_env=False) as client:
        if args.origin:
            client.headers['Origin'] = args.origin
            preflight = client.options('/api/v1/documents', headers={
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'content-type,x-api-key,x-correlation-id'})
            preflight.raise_for_status()
            assert preflight.headers['access-control-allow-origin'] == args.origin
        health = client.get('/api/v1/health')
        health.raise_for_status()
        assert health.json()['status'] == 'ok'
        assert client.get('/docs').status_code == 200
        schema = client.get('/openapi.json')
        schema.raise_for_status()
        assert '/api/v1/documents' in schema.json()['paths']
        response = client.post('/api/v1/documents', json={
            'kind': 'invoice', 'invoice_number': f'SMOKE-{uuid4()}', 'vendor_id': 'SMOKE',
            'amount': '125000.00', 'po_amount': '120000.00', 'currency': 'INR'})
        response.raise_for_status()
        workflow_id = response.json()['id']
        assert datetime.fromisoformat(response.json()['created_at'].replace('Z', '+00:00')).utcoffset() == timedelta(0)
        result = client.post(f'/api/v1/workflows/{workflow_id}/analyze')
        result.raise_for_status()
        assert result.json()['status'] == 'pending_approval'
        assert result.json()['payment_authorized'] is False
        report = client.get(f'/api/v1/workflows/{workflow_id}/report')
        report.raise_for_status()
        assert report.json()['id'] == workflow_id
        assert report.json()['findings'] == result.json()['findings']
        listing = client.get('/api/v1/workflows', params={'status': 'pending_approval', 'limit': 200})
        listing.raise_for_status()
        assert any(item['id'] == workflow_id for item in listing.json()['items'])
        if args.origin:
            assert listing.headers['access-control-allow-origin'] == args.origin
            assert 'X-Correlation-ID' in listing.headers['access-control-expose-headers']
        decision = client.post(f'/api/v1/approvals/{workflow_id}', json={
            'decision': 'reject', 'reviewer': 'smoke-test', 'reason': 'Verification-only case'})
        decision.raise_for_status()
        assert decision.json()['status'] == 'rejected'
        print(f'HTTP smoke passed: health, Swagger, OpenAPI, submission, analysis, report, listing, UTC timestamps, rejection ({workflow_id})')


if __name__ == '__main__':
    main()
