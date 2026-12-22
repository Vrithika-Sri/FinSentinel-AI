from typing import TypedDict

from app.models.contracts import AgentResult, Document, Finding


class WorkflowState(TypedDict):
    workflow_id: str
    correlation_id: str
    document: Document
    duplicate: bool
    findings: list[Finding]
    results: dict[str, AgentResult]
    missing: list[str]
    status: str
    reason: str
