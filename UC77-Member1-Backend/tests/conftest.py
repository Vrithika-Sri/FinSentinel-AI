import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def settings(tmp_path):
    return Settings(_env_file=None, database_url=f'sqlite:///{tmp_path}/test.db')


@pytest.fixture
def client(settings):
    with TestClient(create_app(settings)) as client:
        yield client


@pytest.fixture
def invoice():
    return {'kind': 'invoice', 'invoice_number': 'INV-1', 'vendor_id': 'V-1',
            'amount': '125000.00', 'po_amount': '120000.00', 'currency': 'INR'}


def submit_analyze(client, document):
    response = client.post('/api/v1/documents', json=document)
    assert response.status_code == 201, response.text
    response = client.post(f"/api/v1/workflows/{response.json()['id']}/analyze")
    assert response.status_code == 200, response.text
    return response.json()
