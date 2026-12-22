import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  BackendApprovalDecision,
  BackendWorkflowView,
  FastApiValidationItem,
} from '../../types/backend';
import {
  FINDING_SEVERITY_VARIANT,
  WORKFLOW_STATUS_META,
} from '../invoices/backendWorkflowDisplay';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface BackendApprovalDecisionModalProps {
  workflow: BackendWorkflowView | null;
  initialDecision: BackendApprovalDecision;
  defaultReviewerName?: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  errorStatusCode: number | null;
  validationDetails: FastApiValidationItem[];
  onClose: () => void;
  onSubmit: (params: {
    workflowId: string;
    decision: BackendApprovalDecision;
    reason: string;
    reviewer: string;
  }) => Promise<void>;
}

const MIN_REASON_LENGTH = 3;
const MAX_REASON_LENGTH = 2000;
const MAX_REVIEWER_LENGTH = 100;

export function BackendApprovalDecisionModal({
  workflow,
  initialDecision,
  defaultReviewerName = 'Finance Controller',
  isSubmitting,
  errorMessage,
  errorStatusCode,
  validationDetails,
  onClose,
  onSubmit,
}: BackendApprovalDecisionModalProps) {
  const [decision, setDecision] =
    useState<BackendApprovalDecision>(initialDecision);
  const [reviewer, setReviewer] = useState(defaultReviewerName);
  const [reason, setReason] = useState('');
  const [clientError, setClientError] = useState<string | null>(null);

  useEffect(() => {
    if (!workflow) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [workflow, isSubmitting, onClose]);

  if (!workflow) {
    return null;
  }

  const isActionable =
    workflow.status === 'held' || workflow.status === 'pending_approval';
  const trimmedReviewer = reviewer.trim();
  const trimmedReason = reason.trim();
  const statusMeta = WORKFLOW_STATUS_META[workflow.status];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !isActionable) {
      return;
    }

    if (
      trimmedReviewer.length < 1 ||
      trimmedReviewer.length > MAX_REVIEWER_LENGTH
    ) {
      setClientError(
        `Reviewer display name must be between 1 and ${MAX_REVIEWER_LENGTH} characters.`,
      );
      return;
    }

    if (trimmedReason.length < MIN_REASON_LENGTH) {
      setClientError(
        `Decision reason must be at least ${MIN_REASON_LENGTH} characters (after trimming whitespace).`,
      );
      return;
    }

    if (trimmedReason.length > MAX_REASON_LENGTH) {
      setClientError(
        `Decision reason cannot exceed ${MAX_REASON_LENGTH} characters.`,
      );
      return;
    }

    setClientError(null);
    await onSubmit({
      workflowId: workflow.id,
      decision,
      reason: trimmedReason,
      reviewer: trimmedReviewer,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Record approval decision for ${workflow.id}`}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-indigo-700">
                {workflow.id}
              </span>
              <Badge variant={statusMeta.variant} dot>
                {statusMeta.shortLabel}
              </Badge>
              <Badge variant="neutral">Payment Authorized: false</Badge>
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Record Backend Workflow Decision
            </h2>
            <p className="text-xs text-slate-500">
              POST /api/v1/approvals/{workflow.id} · Updates workflow decision
              state only
            </p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close approval decision dialog"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-6"
        >
          {/* High-risk hold emphasis */}
          {workflow.status === 'held' ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">
                  High-Risk Workflow Hold (status: held)
                </p>
                <p className="mt-0.5 text-rose-800">
                  Review all risk findings carefully before approving or
                  rejecting this case.
                </p>
              </div>
            </div>
          ) : null}

          {/* Workflow Summary & Findings Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {workflow.document.kind === 'invoice' ? 'Invoice' : 'Expense'}{' '}
                {workflow.document.invoice_number ??
                  workflow.document.employee_id ??
                  workflow.document.document_ref ??
                  workflow.id}
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {workflow.document.amount
                  ? `${workflow.document.amount} ${workflow.document.currency ?? ''}`
                  : 'Amount not provided'}
              </span>
            </div>
            {workflow.reason ? (
              <p className="mt-1.5 text-slate-700">
                <span className="font-medium text-slate-900">
                  Current backend reason:
                </span>{' '}
                {workflow.reason}
              </p>
            ) : null}

            {workflow.findings.length > 0 ? (
              <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Findings ({workflow.findings.length})
                </p>
                <ul className="space-y-1">
                  {workflow.findings.slice(0, 3).map((finding, idx) => (
                    <li
                      key={`${finding.code}-${idx}`}
                      className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700"
                    >
                      <Badge variant={FINDING_SEVERITY_VARIANT[finding.severity]}>
                        {finding.severity.toUpperCase()}
                      </Badge>
                      <code className="font-mono font-semibold text-slate-800">
                        {finding.code}
                      </code>
                      <span>— {finding.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {/* Decision Selector */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">
              Decision <span className="text-rose-500">*</span>
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDecision('approve')}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
                  decision === 'approve'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Approve Workflow
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDecision('reject')}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
                  decision === 'reject'
                    ? 'border-rose-600 bg-rose-50 text-rose-800 ring-1 ring-rose-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <XCircle className="h-4 w-4 text-rose-600" />
                Reject Workflow
              </button>
            </div>
          </div>

          {/* Reviewer Display Name */}
          <div>
            <label
              htmlFor="backend-reviewer-name"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Reviewer Display Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <UserCheck
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="backend-reviewer-name"
                type="text"
                maxLength={MAX_REVIEWER_LENGTH}
                value={reviewer}
                disabled={isSubmitting}
                onChange={(event) => setReviewer(event.target.value)}
                placeholder="e.g. Vrithika Sri"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Display value only for audit notes — not a verified or
              authenticated identity (<code>AUTH_ENABLED=false</code>).
            </p>
          </div>

          {/* Decision Reason */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="backend-decision-reason"
                className="text-xs font-medium text-slate-700"
              >
                Decision Reason <span className="text-rose-500">*</span>{' '}
                <span className="text-slate-400">(3–2000 characters)</span>
              </label>
              <span
                className={`text-[11px] tabular-nums ${
                  trimmedReason.length > MAX_REASON_LENGTH
                    ? 'font-semibold text-rose-600'
                    : 'text-slate-400'
                }`}
              >
                {trimmedReason.length} / {MAX_REASON_LENGTH}
              </span>
            </div>
            <textarea
              id="backend-decision-reason"
              rows={3}
              maxLength={MAX_REASON_LENGTH}
              value={reason}
              disabled={isSubmitting}
              onChange={(event) => {
                setReason(event.target.value);
                if (clientError) {
                  setClientError(null);
                }
              }}
              placeholder="Enter justification for approving or rejecting this workflow..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          {/* Payment Guardrail Reminder */}
          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-700">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
            <span>
              <strong>No Payment Execution:</strong> Approving or rejecting a
              workflow updates review governance only.{' '}
              <code className="font-mono">payment_authorized</code> stays{' '}
              <code className="font-mono">false</code> and no funds are paid or
              transferred.
            </span>
          </div>

          {/* Validation or Backend Errors */}
          {clientError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{clientError}</span>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="space-y-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      Decision Request Failed
                    </span>
                    {errorStatusCode ? (
                      <Badge variant="danger">HTTP {errorStatusCode}</Badge>
                    ) : null}
                  </div>
                  <p className="text-rose-800">{errorMessage}</p>
                </div>
              </div>
              {validationDetails.length > 0 ? (
                <ul className="list-disc space-y-0.5 pl-6 text-[11px] text-rose-800">
                  {validationDetails.map((detail, idx) => {
                    const loc = Array.isArray(detail.loc)
                      ? detail.loc.join('.')
                      : 'field';
                    return (
                      <li key={`${loc}-${idx}`}>
                        <span className="font-mono font-medium">{loc}</span>:{' '}
                        {detail.msg ?? 'Invalid input'}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          ) : null}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !isActionable}
              icon={
                isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : decision === 'approve' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )
              }
            >
              {isSubmitting
                ? 'Recording Decision...'
                : decision === 'approve'
                  ? 'Confirm Approve'
                  : 'Confirm Reject'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
