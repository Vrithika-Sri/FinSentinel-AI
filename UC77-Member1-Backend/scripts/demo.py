"""Run all six scenarios against an isolated SQLite database; write verified traces."""
import json
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def main():
    root = Path(__file__).resolve().parents[1]
    scenarios = json.loads((root / 'sample_data/scenarios.json').read_text())
    results = []
    with tempfile.TemporaryDirectory() as directory:
        app = create_app(Settings(_env_file=None, database_url=f'sqlite:///{directory}/demo.db'))
        with TestClient(app) as client:
            for scenario in scenarios:
                submitted = client.post('/api/v1/documents', json=scenario['document'])
                submitted.raise_for_status()
                response = client.post(f"/api/v1/workflows/{submitted.json()['id']}/analyze")
                response.raise_for_status()
                result = response.json()
                assert result['status'] == scenario['expected_status'], result
                results.append({'scenario': scenario['name'], 'result': result})
                print(f"{scenario['name']}: {result['status']} - {result['reason']}")
    (root / 'sample_data/demo_results.json').write_text(json.dumps(results, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
