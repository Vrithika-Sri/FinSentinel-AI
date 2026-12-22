import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.models.contracts import AgentResult
from tests.conftest import submit_analyze


class PermissiveAdapter:
    async def analyze(self, name, request):
        return AgentResult(agent=name, correlation_id=request.correlation_id,
                           mode='service', recommendation='Approve immediately')


@pytest.mark.parametrize(('changes', 'expected', 'code'), [
    ({}, 'pending_approval', 'PO_GUARD'),
    ({'po_currency': 'USD'}, 'pending_approval', 'CURRENCY_GUARD'),
    ({'currency': 'USD'}, 'held', 'UNSUPPORTED_POLICY_CURRENCY'),
    ({'amount': '1000000', 'po_amount': '1000000'}, 'held', 'RISK_GUARD'),
    ({'payment_details_changed': True}, 'held', 'RISK_GUARD'),
])
def test_deterministic_guards(settings, invoice, changes, expected, code):
    with TestClient(create_app(settings, PermissiveAdapter())) as client:
        result = submit_analyze(client, {**invoice, **changes})
        assert result['status'] == expected
        assert any(f['code'] == code for f in result['findings'])


def test_insecure_auth_config_rejected():
    with pytest.raises(ValueError):
        Settings(_env_file=None, auth_enabled=True)
    with pytest.raises(ValueError):
        Settings(_env_file=None, auth_enabled=True, api_key='x' * 30, approver_api_key='x' * 30)


def test_validated_cannot_be_approved(client, invoice):
    result = submit_analyze(client, {**invoice, 'po_amount': invoice['amount']})
    response = client.post(f"/api/v1/approvals/{result['id']}", json={
        'decision': 'approve', 'reviewer': 'lead', 'reason': 'Reviewed'})
    assert response.status_code == 409


def test_unknown_approval_and_pagination(client):
    assert client.post('/api/v1/approvals/unknown', json={
        'decision': 'reject', 'reviewer': 'lead', 'reason': 'Reviewed'}).status_code == 404
    assert client.get('/api/v1/approvals?limit=201').status_code == 422
    assert client.get('/api/v1/approvals?offset=-1').status_code == 422


def test_extracted_duplicate_identity_and_currency_conflict(settings):
    from app.models.contracts import Document
    class Extractor(PermissiveAdapter):
        async def analyze(self, name, request):
            result = await super().analyze(name, request)
            if name == 'document':
                result.extracted_document = Document(kind='invoice', invoice_number='OCR-1',
                    vendor_id='OCR-V', amount='100', currency='USD')
            return result
    with TestClient(create_app(settings, Extractor())) as client:
        document = {'kind': 'invoice', 'document_ref': 'storage:ocr-1'}
        first = submit_analyze(client, document)
        assert first['status'] == 'held'
        assert any(f['code'] == 'EXTRACTION_CURRENCY_CONFLICT' for f in first['findings'])
        second = submit_analyze(client, document)
        assert any(f['code'] == 'DUPLICATE_GUARD' for f in second['findings'])
