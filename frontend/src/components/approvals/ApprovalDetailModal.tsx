import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  History,
  MessageSquarePlus,
  RotateCcw,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  canRoleActOnApproval,
  describeStageTransition,
  isApprovalOverdue,
  type ApprovalActionType,
} from '../../services/financeService';
import {
  formatDateTime,
  formatINR,
  formatShortDate,
} from '../../services/formatters';
import type {
  ApprovalRecord,
  ApprovalStatus,
  ApproverRole,
  DuplicateDetectionRecord,
  ExceptionRecord,
  FraudAlertRecord,
  FraudRiskTier,
  GstinValidationRecord,
  InvoiceRiskAssessment,
  ManagedInvoice,
  TransactionAnomalyRecord,
  VendorRiskProfile,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ApprovalTimeline } from './ApprovalTimeline';

const STATUS_BADGE_MAP: Record<ApprovalStatus, BadgeVariant> = {
  Pending: 'info',
  Approved: 'success',
  Rejected: 'danger',
  'Changes Requested': 'indigo',
  Escalated: 'warning',
};

const RISK_TIER_BADGE: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

export interface IntegratedApprovalContext {
  invoice: ManagedInvoice | null;
  exceptions: ExceptionRecord[];
  riskAssessment: InvoiceRiskAssessment | null;
  duplicates: DuplicateDetectionRecord[];
  vendorProfile: VendorRiskProfile | null;
  gstinRecord: GstinValidationRecord | null;
  anomalies: TransactionAnomalyRecord[];
  fraudAlerts: FraudAlertRecord[];
}

interface ApprovalDetailModalProps {
  record: ApprovalRecord;
  activeRole: ApproverRole;
  context: IntegratedApprovalContext;
  isPreviewOpen?: boolean;
  onClose: () => void;
  onExecuteAction: (
    approvalId: string,
    actionType: ApprovalActionType,
    comment: string,
    hasUnresolvedCriticalException: boolean,
    seniorOverrideConfirmed: boolean,
  ) => { ok: boolean; message: string };
  onOpenInvoicePreview: (invoiceId: string) => void;
}

export function ApprovalDetailModal({
  record,
  activeRole,
  context,
  isPreviewOpen = false,
  onClose,
  onExecuteAction,
  onOpenInvoicePreview,
}: ApprovalDetailModalProps) {
  const navigate = useNavigate();
  const [comment, setComment] = useState('');
  const [seniorOverrideConfirmed, setSeniorOverrideConfirmed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPreviewOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreviewOpen, onClose]);

  const {
    invoice,
    exceptions,
    riskAssessment,
    duplicates,
    vendorProfile,
    gstinRecord,
    anomalies,
    fraudAlerts,
  } = context;

  const hasUnresolvedCriticalException = exceptions.some(
    (exc) =>
      exc.severity === 'Critical' &&
      exc.resolutionStatus !== 'Resolved' &&
      exc.resolutionStatus !== 'Rejected',
  );

  const authCheck = canRoleActOnApproval(record, activeRole);
  const overdue = isApprovalOverdue(record);
  const isHighOrCriticalRisk =
    riskAssessment &&
    (riskAssessment.tier === 'High' || riskAssessment.tier === 'Critical');

  // Determine whether this approval step would finalize the workflow
  const currentStageIdx = record.stages.findIndex(
    (s) => s.role === record.currentApproverRole,
  );
  const isFinalStep =
    currentStageIdx !== -1 &&
    record.stages.findIndex(
      (s, idx) =>
        idx > currentStageIdx && s.required && s.status !== 'Completed',
    ) === -1;

  const handleAction = (actionType: ApprovalActionType) => {
    setActionError(null);
    setActionSuccess(null);

    const result = onExecuteAction(
      record.id,
      actionType,
      comment,
      hasUnresolvedCriticalException,
      seniorOverrideConfirmed,
    );

    if (!result.ok) {
      setActionError(result.message);
      return;
    }

    setComment('');
    setSeniorOverrideConfirmed(false);
    setActionSuccess(result.message);
  };

  // Financial comparison values from linked exception or invoice
  const primaryException = exceptions[0];
  const poAmount =
    primaryException?.financialComparison.purchaseOrderAmount ??
    invoice?.totalAmount ??
    record.invoiceAmount;
  const grnAmount =
    primaryException?.financialComparison.goodsReceiptAmount ??
    invoice?.totalAmount ??
    record.invoiceAmount;
  const taxAmount =
    primaryException?.financialComparison.taxAmount ??
    invoice?.taxAmount ??
    Math.round(record.invoiceAmount * 0.1525);
  const varianceAmount =
    primaryException?.financialComparison.differenceDetected ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Review approval ${record.id}`}
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600">
                {record.id}
              </span>
              <Badge variant={STATUS_BADGE_MAP[record.status]} dot>
                {record.status}
              </Badge>
              <Badge variant="neutral">{record.currentLevel}</Badge>
              {overdue ? (
                <Badge variant="danger">Overdue SLA</Badge>
              ) : null}
              {riskAssessment ? (
                <Badge variant={RISK_TIER_BADGE[riskAssessment.tier]}>
                  {riskAssessment.tier} Risk ({riskAssessment.score}/100)
                </Badge>
              ) : null}
            </div>
            <h2 className="mt-1 truncate text-lg font-semibold text-slate-900">
              {record.vendorName} — {formatINR(record.invoiceAmount)}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close approval review modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left 7 Columns: A. Invoice Info, B. Financial Verification, C. Fraud & Risk, E. Supporting */}
          <div className="space-y-5 lg:col-span-7">
            {/* High / Critical Risk Warning Banner */}
            {isHighOrCriticalRisk && riskAssessment ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
              >
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">
                    {riskAssessment.tier} Risk Invoice Warning (Score:{' '}
                    {riskAssessment.score}/100)
                  </p>
                  <p className="mt-0.5 text-rose-800">
                    Review all Phase 4 fraud indicators and Phase 3 exceptions
                    before authorizing settlement.
                  </p>
                </div>
              </div>
            ) : null}

            {/* A. Invoice Information (Phase 2 Integration) */}
            <section aria-label="Invoice Information">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  A. Invoice Information (Phase 2 Linked)
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenInvoicePreview(record.invoiceId)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Open Document Preview
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <div>
                  <span className="text-[11px] text-slate-500">Invoice ID</span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-blue-600">
                    {record.invoiceId}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-500">
                    Vendor Name
                  </span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900">
                    {invoice?.vendor ?? record.vendorName}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">GSTIN</span>
                  <p className="mt-0.5 font-mono text-xs text-slate-800">
                    {invoice?.gstin ??
                      primaryException?.supportingDocuments.vendorGstin ??
                      vendorProfile?.gstin ??
                      'Not Available'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Invoice Date
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800 tabular-nums">
                    {formatShortDate(
                      invoice?.invoiceDate ??
                        primaryException?.supportingDocuments.invoiceDate ??
                        record.submittedDate,
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Due Date</span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800 tabular-nums">
                    {formatShortDate(invoice?.dueDate ?? record.dueDate)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">PO Number</span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                    {invoice?.poNumber ??
                      primaryException?.supportingDocuments.poRef.split(' ')[0] ??
                      'Not Linked'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Invoice Amount
                  </span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                    {formatINR(invoice?.totalAmount ?? record.invoiceAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Tax Amount</span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-800 tabular-nums">
                    {formatINR(taxAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Invoice Status
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800">
                    {invoice?.processingStatus ?? 'Linked via Workflow'}
                  </p>
                </div>
              </div>
            </section>

            {/* B. Financial Verification (Phase 3 Integration) */}
            <section aria-label="Financial Verification">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  B. Financial Verification & Exceptions (Phase 3 Linked)
                </h3>
                {exceptions.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/exceptions');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Open Exceptions
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                ) : null}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="grid grid-cols-2 divide-y divide-slate-100 sm:grid-cols-5 sm:divide-x">
                  <div className="p-3">
                    <span className="text-[11px] text-slate-500">Invoice</span>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                      {formatINR(record.invoiceAmount)}
                    </p>
                  </div>
                  <div className="p-3">
                    <span className="text-[11px] text-slate-500">PO Amount</span>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                      {poAmount !== null ? formatINR(poAmount) : 'Missing PO'}
                    </p>
                  </div>
                  <div className="p-3">
                    <span className="text-[11px] text-slate-500">
                      GRN Amount
                    </span>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                      {grnAmount !== null ? formatINR(grnAmount) : 'Missing GRN'}
                    </p>
                  </div>
                  <div className="p-3">
                    <span className="text-[11px] text-slate-500">Tax</span>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                      {formatINR(taxAmount)}
                    </p>
                  </div>
                  <div className="col-span-2 p-3 sm:col-span-1">
                    <span className="text-[11px] text-slate-500">Variance</span>
                    <p
                      className={`mt-0.5 text-xs font-semibold tabular-nums ${
                        varianceAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatINR(varianceAmount)}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-200 bg-slate-50/70 p-4">
                  {exceptions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No related exception found.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {exceptions.map((exc) => (
                        <div
                          key={exc.id}
                          className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-amber-950">
                              {exc.id} · {exc.category}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant={
                                  exc.severity === 'Critical'
                                    ? 'danger'
                                    : 'warning'
                                }
                              >
                                {exc.severity}
                              </Badge>
                              <Badge variant="neutral">
                                {exc.resolutionStatus}
                              </Badge>
                            </div>
                          </div>
                          <p className="mt-1 text-amber-900">
                            {exc.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* C. Fraud & Risk Assessment (Phase 4 Integration) */}
            <section aria-label="Fraud and Risk Assessment">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  C. Fraud & Risk Assessment (Phase 4 Linked)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/fraud-risk');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Open Fraud & Risk
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>

              {riskAssessment ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <span className="text-[11px] text-slate-500">
                        Rule-Based Risk Score
                      </span>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="text-lg font-semibold text-slate-900 tabular-nums">
                          {riskAssessment.score}/100
                        </span>
                        <Badge variant={RISK_TIER_BADGE[riskAssessment.tier]}>
                          {riskAssessment.tier}
                        </Badge>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <span className="text-[11px] text-slate-500">
                        GSTIN Check
                      </span>
                      <p className="mt-0.5 font-medium text-slate-800">
                        {gstinRecord?.validationStatus ?? 'Valid Format (Local)'}
                      </p>
                    </div>
                  </div>

                  {/* Factor Contributions */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {riskAssessment.factors
                      .filter((f) => f.points > 0)
                      .map((factor) => (
                        <div
                          key={factor.id}
                          className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-slate-800">
                            <span>{factor.label}</span>
                            <span className="font-mono text-rose-600 tabular-nums">
                              +{factor.points}/{factor.maxWeight}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-600">
                            {factor.explanation}
                          </p>
                        </div>
                      ))}
                  </div>

                  {/* Related Signals Summary */}
                  <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        Vendor Risk Profile
                      </span>
                      <p className="mt-0.5 text-slate-800">
                        {vendorProfile
                          ? `${vendorProfile.riskTier} (${vendorProfile.riskScore}/100) · ${vendorProfile.bankVerificationNote}`
                          : 'No elevated vendor master flags'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        Duplicate & Anomaly Findings
                      </span>
                      <p className="mt-0.5 text-slate-800">
                        {duplicates.length} duplicate checks ·{' '}
                        {anomalies.length} anomalies · {fraudAlerts.length}{' '}
                        fraud alerts
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                  No elevated Phase 4 fraud-risk record found for{' '}
                  {record.invoiceId}. Standard low-risk routing applies.
                </div>
              )}
            </section>

            {/* E. Supporting Information & Notes */}
            <section aria-label="Supporting Information">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                E. Supporting Information & Previous Notes
              </h3>
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Document Ref
                    </span>
                    <p className="mt-0.5 font-mono text-slate-800">
                      {record.documentReference}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Exception Refs
                    </span>
                    <p className="mt-0.5 font-mono text-slate-800">
                      {record.linkedExceptionIds.length > 0
                        ? record.linkedExceptionIds.join(', ')
                        : 'None'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Fraud Alert Refs
                    </span>
                    <p className="mt-0.5 font-mono text-slate-800">
                      {record.linkedFraudAlertIds.length > 0
                        ? record.linkedFraudAlertIds.join(', ')
                        : 'None'}
                    </p>
                  </div>
                </div>

                {exceptions.some((e) => e.investigationHistory.length > 0) ||
                fraudAlerts.some((a) => a.investigationHistory.length > 0) ? (
                  <div className="border-t border-slate-200 pt-3">
                    <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                      Prior Exception / Fraud Investigation Notes
                    </p>
                    <ul className="space-y-1.5">
                      {exceptions.flatMap((exc) =>
                        exc.investigationHistory.map((h) => (
                          <li key={h.id} className="text-[11px] text-slate-700">
                            <span className="font-mono font-semibold">
                              [{exc.id}]
                            </span>{' '}
                            {h.actor}: {h.note ?? h.action}
                          </li>
                        )),
                      )}
                      {fraudAlerts.flatMap((al) =>
                        al.investigationHistory.map((h) => (
                          <li key={h.id} className="text-[11px] text-slate-700">
                            <span className="font-mono font-semibold">
                              [{al.id}]
                            </span>{' '}
                            {h.actor}: {h.note ?? h.action}
                          </li>
                        )),
                      )}
                    </ul>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* Right 5 Columns: D. Approval Timeline, Approval Actions, Approval History */}
          <div className="flex flex-col space-y-5 lg:col-span-5">
            {/* D. Approval Progress Timeline */}
            <section aria-label="Approval Progress Timeline">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                D. Approval Progress Timeline
              </h3>
              <ApprovalTimeline record={record} />
            </section>

            {/* Approval Decision Controls */}
            <section
              aria-label="Approval Actions"
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Approval Decision Controls
                </h3>
                <Badge variant="indigo">Demo: {activeRole}</Badge>
              </div>

              {!authCheck.allowed ? (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {authCheck.reason}
                </div>
              ) : null}

              {hasUnresolvedCriticalException && isFinalStep ? (
                <div className="mt-3 space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <p>
                      <strong>Policy Guard:</strong> Unresolved Critical
                      exception(s) block final approval.
                    </p>
                  </div>
                  {activeRole === 'CFO / Senior Finance Approver' ? (
                    <label className="flex cursor-pointer items-start gap-2 pt-1 text-[11px] font-medium text-rose-950">
                      <input
                        type="checkbox"
                        checked={seniorOverrideConfirmed}
                        onChange={(e) =>
                          setSeniorOverrideConfirmed(e.target.checked)
                        }
                        className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                      />
                      <span>
                        CFO Senior Approver Policy Override (mandatory
                        justification comment required)
                      </span>
                    </label>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-3 space-y-2">
                <label
                  htmlFor="approval-action-comment"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Comments / Decision Rationale
                </label>
                <textarea
                  id="approval-action-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (actionError) {
                      setActionError(null);
                    }
                  }}
                  placeholder="Enter approval remarks, rejection reason (required), change instructions (required), or escalation note..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
              </div>

              {actionError ? (
                <div
                  role="alert"
                  className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {actionError}
                </div>
              ) : null}

              {actionSuccess ? (
                <div
                  role="status"
                  className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                >
                  {actionSuccess}
                </div>
              ) : null}

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!authCheck.allowed}
                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  onClick={() => handleAction('Approve')}
                  className="bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500"
                >
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!authCheck.allowed}
                  icon={<XCircle className="h-3.5 w-3.5 text-rose-600" />}
                  onClick={() => handleAction('Reject')}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  Reject
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!authCheck.allowed}
                  icon={<RotateCcw className="h-3.5 w-3.5 text-indigo-600" />}
                  onClick={() => handleAction('Request Changes')}
                >
                  Request Changes
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!authCheck.allowed}
                  icon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                  onClick={() => handleAction('Escalate')}
                >
                  Escalate
                </Button>
              </div>

              <div className="mt-2 flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<MessageSquarePlus className="h-3.5 w-3.5" />}
                  onClick={() => handleAction('Add Comment')}
                  className="w-full border border-slate-200 bg-white"
                >
                  Add Comment Only
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<FileText className="h-3.5 w-3.5 text-blue-600" />}
                  onClick={() => onOpenInvoicePreview(record.invoiceId)}
                  className="w-full border border-slate-200 bg-white"
                >
                  Invoice Preview
                </Button>
              </div>
            </section>

            {/* Chronological Approval History for this Record */}
            <section
              aria-label="Approval Activity History"
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <History className="h-3.5 w-3.5 text-indigo-600" />
                  Approval Activity Log
                </h3>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {record.history.length} entries
                </span>
              </div>

              <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                {record.history.map((entry) => {
                  const stageInfo = describeStageTransition(entry);
                  return (
                    <div
                      key={entry.id}
                      className="relative border-l-2 border-slate-200 pl-3.5 pb-1"
                    >
                      <span className="absolute top-1 -left-[5px] h-2 w-2 rounded-full bg-blue-600" />
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-900">
                          {entry.action}
                        </span>
                        <Badge variant={STATUS_BADGE_MAP[entry.newStatus]}>
                          Workflow: {entry.previousStatus} → {entry.newStatus}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                        Stage ({stageInfo.stageLabel}):{' '}
                        {stageInfo.previousStageStatus} →{' '}
                        {stageInfo.newStageStatus}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {entry.approverName} ({entry.approverRole}) ·{' '}
                        {formatDateTime(entry.timestamp)}
                      </p>
                      <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                        {entry.comment}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <span className="text-xs text-slate-500">
            Local state simulation — changes are not persisted to a live
            database.
          </span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close Review
          </Button>
        </div>
      </div>
    </div>
  );
}
