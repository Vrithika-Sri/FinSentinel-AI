import {
  AlertCircle,
  Clock,
  FileJson,
  History,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type {
  BackendAgentResult,
  BackendWorkflowView,
} from '../../types/backend';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  FINDING_SEVERITY_VARIANT,
  WORKFLOW_STATUS_META,
  formatBackendTimestamp,
} from './backendWorkflowDisplay';

interface BackendWorkflowReportModalProps {
  workflowId: string | null;
  report: BackendWorkflowView | null;
  isLoading: boolean;
  errorMessage: string | null;
  errorStatusCode: number | null;
  footerNote?: string;
  onClose: () => void;
  onRetry: () => void;
}

export function BackendWorkflowReportModal({
  workflowId,
  report,
  isLoading,
  errorMessage,
  errorStatusCode,
  footerNote = 'Read-only backend workflow report · payment_authorized is always false.',
  onClose,
  onRetry,
}: BackendWorkflowReportModalProps) {
  useEffect(() => {
    if (!workflowId) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [workflowId, onClose]);

  if (!workflowId) {
    return null;
  }

  const statusMeta = report ? WORKFLOW_STATUS_META[report.status] : null;
  const agentResults = report
    ? (Object.values(report.results).filter(Boolean) as BackendAgentResult[])
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Backend workflow report for ${workflowId}`}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-indigo-700">
                {workflowId}
              </span>
              {statusMeta ? (
                <Badge variant={statusMeta.variant} dot>
                  {statusMeta.label}
                </Badge>
              ) : null}
              <Badge variant="neutral">Payment Authorized: false</Badge>
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Backend Workflow Report
            </h2>
            <p className="text-xs text-slate-500">
              Read-only detail report from GET /api/v1/workflows/{workflowId}/report
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close workflow report"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900">
                  Loading workflow report...
                </p>
                <p className="text-xs text-slate-500">
                  Fetching findings, agent outputs, and audit trail from FastAPI.
                </p>
              </div>
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">Unable to Load Workflow Report</p>
                    {errorStatusCode ? (
                      <Badge variant="danger">HTTP {errorStatusCode}</Badge>
                    ) : null}
                  </div>
                  <p className="text-rose-800">{errorMessage}</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={onRetry}
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Retry Report Fetch
                  </Button>
                </div>
              </div>
            </div>
          ) : report && statusMeta ? (
            <>
              {/* Metadata & Payment Safety */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Workflow Overview
                  </p>
                  <p className="mt-1.5 font-medium text-slate-900">
                    {statusMeta.summary}
                  </p>
                  <p className="mt-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-slate-700">
                    <span className="font-semibold text-slate-900">Reason:</span>{' '}
                    {report.reason || 'No summary reason recorded.'}
                  </p>
                  <div className="mt-3 space-y-1 text-[11px] text-slate-600">
                    <div>
                      Correlation ID:{' '}
                      <code className="font-mono text-slate-900">
                        {report.correlation_id}
                      </code>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Created: {formatBackendTimestamp(report.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Updated: {formatBackendTimestamp(report.updated_at)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Submitted Document Payload
                    </p>
                    <FileJson className="h-4 w-4 text-indigo-600" />
                  </div>
                  <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                    <div>
                      <dt className="text-slate-500">Kind</dt>
                      <dd className="font-medium capitalize text-slate-900">
                        {report.document.kind}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Amount</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {report.document.amount
                          ? `${report.document.amount} ${report.document.currency ?? ''}`
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Invoice Number</dt>
                      <dd className="font-mono text-slate-800">
                        {report.document.invoice_number ?? '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Vendor / Employee</dt>
                      <dd className="font-mono text-slate-800">
                        {report.document.vendor_id ??
                          report.document.employee_id ??
                          '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">PO Amount</dt>
                      <dd className="font-mono text-slate-800 tabular-nums">
                        {report.document.po_amount
                          ? `${report.document.po_amount} ${report.document.po_currency ?? ''}`
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Vendor Risk</dt>
                      <dd className="text-slate-800">
                        {report.document.vendor_risk ?? 'unknown'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500">Document Reference</dt>
                      <dd className="truncate font-mono text-slate-800">
                        {report.document.document_ref ?? '—'}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-700">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-slate-600" />
                    <span>
                      payment_authorized: false — Analysis never authorizes
                      payment.
                    </span>
                  </div>
                </div>
              </div>

              {/* Findings */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-slate-600" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Findings ({report.findings.length})
                  </h3>
                </div>
                {report.findings.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No findings recorded for this workflow.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {report.findings.map((finding, idx) => (
                      <li
                        key={`${finding.code}-${finding.source}-${idx}`}
                        className="py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={FINDING_SEVERITY_VARIANT[finding.severity]}
                          >
                            {finding.severity.toUpperCase()}
                          </Badge>
                          <code className="font-mono text-[11px] font-semibold text-slate-800">
                            {finding.code}
                          </code>
                          <span className="text-[11px] text-slate-500">
                            source: {finding.source}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">
                          {finding.message}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Agent Results */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-3 text-xs font-semibold text-slate-900">
                  Agent Results ({agentResults.length})
                </h3>
                {agentResults.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No agent results available yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {agentResults.map((result) => (
                      <div
                        key={result.agent}
                        className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold capitalize text-slate-900">
                            {result.agent} Agent
                          </span>
                          <Badge variant="neutral">mode: {result.mode}</Badge>
                        </div>
                        <p className="mt-1.5 text-slate-700">
                          {result.recommendation || 'No recommendation text'}
                        </p>
                        {result.findings.length > 0 ? (
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Agent findings: {result.findings.length}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audit Entries */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-600" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Audit Entries ({report.audit.length})
                  </h3>
                </div>
                {report.audit.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No audit entries recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {report.audit.map((entry) => {
                      const hasDetails =
                        entry.details && Object.keys(entry.details).length > 0;
                      return (
                        <div
                          key={entry.sequence}
                          className="space-y-1 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                #{entry.sequence}
                              </span>
                              <code className="font-mono font-medium text-slate-900">
                                {entry.event}
                              </code>
                            </div>
                            <span className="text-[11px] text-slate-500">
                              {formatBackendTimestamp(entry.created_at)}
                            </span>
                          </div>
                          {hasDetails ? (
                            <pre className="overflow-x-auto rounded bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                              {JSON.stringify(entry.details)}
                            </pre>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-3">
          <span className="text-[11px] text-slate-500">{footerNote}</span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
