"""Export machine-readable contracts directly from runtime Pydantic models."""
import json
from pathlib import Path

from app.main import create_app
from app.models.contracts import (AgentRequest, AgentResult, ApprovalRequest, Document,
                                  WorkflowPage, WorkflowSummary, WorkflowView)


def main():
    destination = Path(__file__).resolve().parents[1] / 'docs' / 'schemas'
    destination.mkdir(parents=True, exist_ok=True)
    for model in (AgentRequest, AgentResult, ApprovalRequest, Document, WorkflowView, WorkflowSummary, WorkflowPage):
        (destination / f'{model.__name__}.json').write_text(
            json.dumps(model.model_json_schema(), indent=2), encoding='utf-8')
    (destination / 'openapi.json').write_text(json.dumps(create_app().openapi(), indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
