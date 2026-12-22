from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Contract(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class Status(StrEnum):
    submitted = 'submitted'
    running = 'running'
    correction_required = 'correction_required'
    pending_approval = 'pending_approval'
    held = 'held'
    validated = 'validated'
    approved = 'approved'
    rejected = 'rejected'
    failed = 'failed'


class Document(Contract):
    kind: Literal['invoice', 'expense']
    invoice_number: str | None = Field(default=None, min_length=1, max_length=100)
    vendor_id: str | None = Field(default=None, min_length=1, max_length=100)
    employee_id: str | None = Field(default=None, min_length=1, max_length=100)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=16, decimal_places=2)
    currency: str = Field(default='INR', pattern=r'^[A-Z]{3}$')
    po_amount: Decimal | None = Field(default=None, ge=0, max_digits=16, decimal_places=2)
    po_currency: str | None = Field(default=None, pattern=r'^[A-Z]{3}$')
    # Opaque storage reference, never fetched by the orchestrator.
    document_ref: str | None = Field(default=None, min_length=1, max_length=500)
    vendor_risk: Literal['unknown', 'low', 'high'] = 'unknown'
    payment_details_changed: bool = False


class Finding(Contract):
    code: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=1000)
    severity: Literal['info', 'warning', 'high'] = 'warning'
    source: str = Field(min_length=1, max_length=100)


class AgentRequest(Contract):
    schema_version: Literal['1.0'] = '1.0'
    workflow_id: str
    correlation_id: str
    document: Document
    duplicate: bool = False
    findings: list[Finding] = Field(default_factory=list)
    expense_limit: Decimal
    high_value_limit: Decimal
    policy_currency: str = Field(default='INR', pattern=r'^[A-Z]{3}$')


class AgentResult(Contract):
    schema_version: Literal['1.0'] = '1.0'
    correlation_id: str
    agent: Literal['document', 'reconciliation', 'fraud', 'policy']
    mode: Literal['mock', 'service']
    findings: list[Finding] = Field(default_factory=list, max_length=100)
    extracted_document: Document | None = None
    recommendation: str = Field(default='', max_length=2000)


class ApprovalRequest(Contract):
    decision: Literal['approve', 'reject']
    reason: str = Field(min_length=3, max_length=2000)
    reviewer: str = Field(min_length=1, max_length=100)


class AuditView(Contract):
    sequence: int
    event: str
    details: dict
    created_at: datetime


class WorkflowSummary(Contract):
    id: str
    correlation_id: str
    status: Status
    document: Document
    reason: str
    payment_authorized: Literal[False] = False
    created_at: datetime
    updated_at: datetime


class WorkflowView(WorkflowSummary):
    findings: list[Finding]
    results: dict[str, AgentResult]
    audit: list[AuditView]


class WorkflowPage(Contract):
    items: list[WorkflowSummary]
    total: int
    limit: int
    offset: int
