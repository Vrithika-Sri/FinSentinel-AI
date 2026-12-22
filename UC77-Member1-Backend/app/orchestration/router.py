from app.models.contracts import Document, Finding


def missing_fields(document: Document) -> list[str]:
    required = ['amount', 'vendor_id', 'invoice_number'] if document.kind == 'invoice' else ['amount', 'employee_id']
    return [name for name in required if getattr(document, name) is None]


def decide(missing: list[str], findings: list[Finding]) -> tuple[str, str]:
    if missing:
        return 'correction_required', 'Missing mandatory fields: ' + ', '.join(missing)
    if any(f.severity == 'high' for f in findings):
        return 'held', 'High-risk findings require authorized human review.'
    if any(f.severity == 'warning' for f in findings):
        return 'pending_approval', 'Exceptions require human review.'
    return 'validated', 'All configured checks completed without exceptions; no payment authorized.'
