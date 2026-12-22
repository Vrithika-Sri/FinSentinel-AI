import asyncio
from typing import Protocol

import httpx

from app.core.config import Settings
from app.models.contracts import AgentRequest, AgentResult, Finding


class AgentAdapter(Protocol):
    async def analyze(self, name: str, request: AgentRequest) -> AgentResult: ...


class IntegrationError(Exception):
    """Safe public error, never includes response bodies or credentials."""


class MockAdapter:
    """Deterministic development fixtures; no OCR, ML, LLM or RAG is performed."""

    async def analyze(self, name: str, request: AgentRequest) -> AgentResult:
        findings = []
        doc = request.document
        if name == 'document' and doc.document_ref:
            findings.append(Finding(code='MOCK_EXTRACTION_UNAVAILABLE', source=name,
                                    message='Mock cannot extract files; supply structured fields.'))
        if name == 'reconciliation' and doc.amount is not None and doc.po_amount is not None:
            if doc.po_currency and doc.po_currency != doc.currency:
                findings.append(Finding(code='CURRENCY_MISMATCH', source=name,
                                        message='Invoice and purchase order currencies differ.'))
            elif doc.amount != doc.po_amount:
                findings.append(Finding(code='PO_MISMATCH', source=name,
                                        message=f'Invoice minus PO = {doc.amount - doc.po_amount:.2f} {doc.currency}.'))
        if name == 'fraud' and request.duplicate:
            findings.append(Finding(code='DUPLICATE_INVOICE', source=name, severity='high',
                                    message='Vendor and invoice number already recorded. Investigate duplicate.'))
        if name == 'policy' and doc.kind == 'expense' and doc.amount and doc.amount > request.expense_limit:
            findings.append(Finding(code='EXPENSE_LIMIT', source=name,
                                    message=f'Expense exceeds configured {request.expense_limit} {doc.currency} limit.'))
        return AgentResult(correlation_id=request.correlation_id, agent=name, mode='mock',
                           findings=findings, recommendation='Development mock; no model inference.')


class HttpAdapter:
    def __init__(self, settings: Settings):
        self.settings = settings

    async def analyze(self, name: str, request: AgentRequest) -> AgentResult:
        url = getattr(self.settings, f'{name}_service_url')
        headers = {'X-Correlation-ID': request.correlation_id}
        if self.settings.agent_api_key:
            headers['X-API-Key'] = self.settings.agent_api_key
        try:
            async with httpx.AsyncClient(timeout=self.settings.agent_timeout_seconds,
                                         follow_redirects=False, trust_env=False) as client:
                async with client.stream('POST', url, json=request.model_dump(mode='json'), headers=headers) as response:
                    response.raise_for_status()
                    body = bytearray()
                    async for chunk in response.aiter_bytes():
                        body.extend(chunk)
                        if len(body) > 1_000_000:
                            raise ValueError('Response too large')
            result = AgentResult.model_validate_json(body)
            if result.agent != name or result.correlation_id != request.correlation_id or result.mode != 'service':
                raise ValueError('Response identity mismatch')
            return result
        except (httpx.HTTPError, ValueError) as exc:
            raise IntegrationError(f'{name} service failed or returned an invalid contract') from exc


async def invoke(adapter: AgentAdapter, name: str, request: AgentRequest, timeout: float):
    try:
        result = await asyncio.wait_for(adapter.analyze(name, request), timeout=timeout)
        # Revalidate even injected adapters at the trust boundary.
        result = AgentResult.model_validate(result.model_dump())
        if result.agent != name or result.correlation_id != request.correlation_id:
            raise IntegrationError(f'{name} response identity mismatch')
        return result
    except TimeoutError as exc:
        raise IntegrationError(f'{name} service timed out') from exc
