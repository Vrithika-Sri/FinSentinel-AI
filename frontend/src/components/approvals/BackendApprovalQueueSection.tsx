import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Inbox,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackendApiError,
  backendWorkflowService,
} from '../../services/backendWorkflowService';
import type {
  BackendApprovalDecision,
  BackendFindingSeverity,
  BackendWorkflowView,
  FastApiValidationItem,
} from '../../types/backend';
import { BackendWorkflowReportModal } from '../invoices/BackendWorkflowReportModal';
import {
  FINDING_SEVERITY_VARIANT,
  WORKFLOW_STATUS_META,
  formatBackendTimestamp,
} from '../invoices/backendWorkflowDisplay';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import { BackendApprovalDecisionModal } from './BackendApprovalDecisionModal';

interface BackendApprovalQueueSectionProps {
  defaultReviewerName?: string;
  onDecisionOrConflict?: () => void;
}

interface QueueErrorState {
  title: string;
  message: string;
  statusCode: number | null;
}

interface DecisionRequestError {
  message: string;
  statusCode: number | null;
  validationDetails: FastApiValidationItem[];
}

function getDocumentReferenceLabel(item: BackendWorkflowView): string {
  const parts: string[] = [];
  if (item.document.invoice_number) {
    parts.push(item.document.invoice_number);
  }
  if (item.document.vendor_id) {
    parts.push(`Vendor: ${item.document.vendor_id}`);
  }
  if (item.document.employee_id) {
    parts.push(`Employee: ${item.document.employee_id}`);
  }
  if (parts.length === 0 && item.document.document_ref) {
    parts.push(item.document.document_ref);
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

function getHighestSeverity(
  findings: BackendWorkflowView['findings'],
): BackendFindingSeverity | null {
  if (findings.some((f) => f.severity === 'high')) {
    return 'high';
  }
  if (findings.some((f) => f.severity === 'warning')) {
    return 'warning';
  }
  if (findings.some((f) => f.severity === 'info')) {
    return 'info';
  }
  return null;
}

function formatQueueError(error: unknown): QueueErrorState {
  if (error instanceof BackendApiError) {
    if (error.statusCode === 401) {
      return {
        title: 'Authentication Required (HTTP 401)',
        message: `${error.message} Enable/provide a valid X-API-Key if backend authentication is active.`,
        statusCode: 401,
      };
    }
    if (error.statusCode === 403) {
      return {
        title: 'Approver Permission Required (HTTP 403)',
        message: `${error.message} Only an authorized approver credential can record decisions.`,
        statusCode: 403,
      };
    }
    return {
      title:
        error.kind === 'network'
          ? 'Backend Unreachable'
          : 'Unable to Load Backend Approval Queue',
      message: error.message,
      statusCode: error.statusCode,
    };
  }
  return {
    title: 'Unable to Load Backend Approval Queue',
    message:
      error instanceof Error
        ? error.message
        : 'Unexpected error while loading pending backend approvals.',
    statusCode: null,
  };
}

export function BackendApprovalQueueSection({
  defaultReviewerName = 'Vrithika Sri',
  onDecisionOrConflict,
}: BackendApprovalQueueSectionProps) {
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [queueItems, setQueueItems] = useState<BackendWorkflowView[] | null>(
    null,
  );
  const [completedRequestKey, setCompletedRequestKey] = useState<string | null>(
    null,
  );
  const [queueError, setQueueError] = useState<
    (QueueErrorState & { key: string }) | null
  >(null);

  const [actionBanner, setActionBanner] = useState<{
    variant: 'success' | 'warning' | 'danger';
    title: string;
    message: string;
  } | null>(null);

  // Report modal state
  const [reportWorkflowId, setReportWorkflowId] = useState<string | null>(null);
  const [report, setReport] = useState<BackendWorkflowView | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<{
    message: string;
    statusCode: number | null;
  } | null>(null);

  // Decision modal state
  const [decisionTarget, setDecisionTarget] = useState<{
    workflow: BackendWorkflowView;
    initialDecision: BackendApprovalDecision;
  } | null>(null);
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);
  const [decisionError, setDecisionError] =
    useState<DecisionRequestError | null>(null);

  const queueRequestSeqRef = useRef(0);
  const reportRequestSeqRef = useRef(0);

  const currentRequestKey = `approvals|${refreshNonce}`;
  const isLoadingQueue = completedRequestKey !== currentRequestKey;
  const activeQueueError =
    queueError?.key === currentRequestKey ? queueError : null;

  useEffect(() => {
    let cancelled = false;
    const requestSeq = queueRequestSeqRef.current + 1;
    queueRequestSeqRef.current = requestSeq;

    backendWorkflowService
      .getPendingApprovals({ limit: 50, offset: 0 })
      .then((items) => {
        if (cancelled || queueRequestSeqRef.current !== requestSeq) {
          return;
        }
        setQueueItems(items);
        setQueueError(null);
      })
      .catch((error) => {
        if (cancelled || queueRequestSeqRef.current !== requestSeq) {
          return;
        }
        setQueueError({
          ...formatQueueError(error),
          key: currentRequestKey,
        });
      })
      .finally(() => {
        if (cancelled || queueRequestSeqRef.current !== requestSeq) {
          return;
        }
        setCompletedRequestKey(currentRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [currentRequestKey]);

  const handleRefreshQueue = () => {
    if (isLoadingQueue) {
      return;
    }
    setRefreshNonce((prev) => prev + 1);
  };

  const loadWorkflowReport = useCallback(async (workflowId: string) => {
    const requestSeq = reportRequestSeqRef.current + 1;
    reportRequestSeqRef.current = requestSeq;

    setReportWorkflowId(workflowId);
    setReport(null);
    setReportError(null);
    setIsLoadingReport(true);

    try {
      const detail = await backendWorkflowService.getWorkflowReport(workflowId);
      if (reportRequestSeqRef.current !== requestSeq) {
        return;
      }
      setReport(detail);
    } catch (error) {
      if (reportRequestSeqRef.current !== requestSeq) {
        return;
      }
      if (error instanceof BackendApiError) {
        setReportError({
          message: error.message,
          statusCode: error.statusCode,
        });
      } else {
        setReportError({
          message:
            error instanceof Error
              ? error.message
              : 'Unable to fetch workflow report.',
          statusCode: null,
        });
      }
    } finally {
      if (reportRequestSeqRef.current === requestSeq) {
        setIsLoadingReport(false);
      }
    }
  }, []);

  const handleCloseReport = useCallback(() => {
    reportRequestSeqRef.current += 1;
    setReportWorkflowId(null);
    setReport(null);
    setReportError(null);
    setIsLoadingReport(false);
  }, []);

  const openDecisionModal = (
    workflow: BackendWorkflowView,
    initialDecision: BackendApprovalDecision,
  ) => {
    if (isSubmittingDecision) {
      return;
    }
    if (workflow.status !== 'held' && workflow.status !== 'pending_approval') {
      return;
    }
    setDecisionError(null);
    setDecisionTarget({ workflow, initialDecision });
  };

  const handleCloseDecisionModal = useCallback(() => {
    if (isSubmittingDecision) {
      return;
    }
    setDecisionTarget(null);
    setDecisionError(null);
  }, [isSubmittingDecision]);

  const handleSubmitDecision = async (params: {
    workflowId: string;
    decision: BackendApprovalDecision;
    reason: string;
    reviewer: string;
  }) => {
    if (isSubmittingDecision) {
      return;
    }

    setIsSubmittingDecision(true);
    setDecisionError(null);

    try {
      const updated = await backendWorkflowService.submitApprovalDecision(
        params.workflowId,
        {
          decision: params.decision,
          reason: params.reason,
          reviewer: params.reviewer,
        },
      );

      setDecisionTarget(null);
      setActionBanner({
        variant: 'success',
        title: `Workflow ${updated.status === 'approved' ? 'Approved' : 'Rejected'} (${updated.id})`,
        message: `Decision recorded by "${params.reviewer}" (display name). Status is now "${updated.status}". payment_authorized remains false — no payment was authorized or transferred.`,
      });

      setRefreshNonce((prev) => prev + 1);
      onDecisionOrConflict?.();
    } catch (error) {
      if (error instanceof BackendApiError) {
        if (error.kind === 'conflict' || error.statusCode === 409) {
          setDecisionTarget(null);
          setActionBanner({
            variant: 'warning',
            title: `Workflow No Longer Actionable (HTTP 409)`,
            message: `${error.message} This workflow may have already been decided or updated elsewhere. The approval queue and workflow history have been refreshed.`,
          });
          setRefreshNonce((prev) => prev + 1);
          onDecisionOrConflict?.();
          return;
        }

        if (error.statusCode === 404) {
          setDecisionTarget(null);
          setActionBanner({
            variant: 'danger',
            title: 'Workflow Not Found (HTTP 404)',
            message: `${error.message} The queue has been refreshed.`,
          });
          setRefreshNonce((prev) => prev + 1);
          onDecisionOrConflict?.();
          return;
        }

        if (error.statusCode === 401 || error.statusCode === 403) {
          const authMessage =
            error.statusCode === 401
              ? `${error.message} A valid X-API-Key credential is required when backend auth is enabled.`
              : `${error.message} Your credential lacks approver permissions required for POST /api/v1/approvals/{id}.`;
          setDecisionError({
            message: authMessage,
            statusCode: error.statusCode,
            validationDetails: error.validationDetails,
          });
          return;
        }

        setDecisionError({
          message: error.message,
          statusCode: error.statusCode,
          validationDetails: error.validationDetails,
        });
        return;
      }

      setDecisionError({
        message:
          error instanceof Error
            ? error.message
            : 'Unexpected error while submitting decision.',
        statusCode: null,
        validationDetails: [],
      });
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const items = queueItems ?? [];
  const heldCount = items.filter((item) => item.status === 'held').length;
  const pendingApprovalCount = items.filter(
    (item) => item.status === 'pending_approval',
  ).length;

  return (
    <>
      <Card className="border-indigo-200/80">
        <CardHeader
          title="Backend Approval Queue"
          subtitle="Live actionable workflows in held or pending_approval status from GET /api/v1/approvals (separate from Phase 5 simulated approval data below)"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo" dot>
                Live API · Port 8001
              </Badge>
              {heldCount > 0 ? (
                <Badge variant="danger">{heldCount} Held</Badge>
              ) : null}
              {pendingApprovalCount > 0 ? (
                <Badge variant="indigo">
                  {pendingApprovalCount} Pending Approval
                </Badge>
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                disabled={isLoadingQueue || isSubmittingDecision}
                onClick={handleRefreshQueue}
                icon={
                  isLoadingQueue ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )
                }
              >
                {isLoadingQueue ? 'Refreshing...' : 'Refresh Queue'}
              </Button>
            </div>
          }
        />

        {/* Reviewer Identity & Payment Safety Strip */}
        <div className="flex flex-col gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-slate-600" />
            <span>
              <strong>Governance Only:</strong> Decisions set backend status to{' '}
              <code className="font-mono">approved</code> or{' '}
              <code className="font-mono">rejected</code> with{' '}
              <code className="font-mono">payment_authorized: false</code>.
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Reviewer name is a display label only (not authenticated identity)
          </span>
        </div>

        {/* Action Confirmation / Conflict Banner */}
        {actionBanner ? (
          <div className="px-5 pt-4">
            <div
              role={actionBanner.variant === 'success' ? 'status' : 'alert'}
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                actionBanner.variant === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : actionBanner.variant === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {actionBanner.variant === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      actionBanner.variant === 'warning'
                        ? 'text-amber-600'
                        : 'text-rose-600'
                    }`}
                  />
                )}
                <div className="space-y-0.5">
                  <p className="font-semibold">{actionBanner.title}</p>
                  <p>{actionBanner.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActionBanner(null)}
                aria-label="Dismiss approval queue banner"
                className="cursor-pointer rounded p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Queue Load Error */}
        {activeQueueError ? (
          <div className="p-5">
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      {activeQueueError.title}
                    </span>
                    {activeQueueError.statusCode ? (
                      <Badge variant="danger">
                        HTTP {activeQueueError.statusCode}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-rose-800">{activeQueueError.message}</p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={isLoadingQueue}
                onClick={handleRefreshQueue}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Retry
              </Button>
            </div>
          </div>
        ) : null}

        {/* Queue Table */}
        {!activeQueueError ? (
          <div className="overflow-x-auto">
            {isLoadingQueue && queueItems === null ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                <p className="text-xs font-medium text-slate-700">
                  Loading pending backend approvals from FastAPI...
                </p>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-5 py-12 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Inbox className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900">
                    No workflows currently awaiting backend approval
                  </p>
                  <p className="text-xs text-slate-500">
                    Only workflows in <code>held</code> or{' '}
                    <code>pending_approval</code> status appear here. Submit and
                    analyze a high-value or high-risk document on the Invoices
                    page to test approval review.
                  </p>
                </div>
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">
                      Workflow ID
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Document &amp; Reference
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Findings &amp; Risk
                    </th>
                    <th scope="col" className="px-5 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item) => {
                    const statusMeta = WORKFLOW_STATUS_META[item.status];
                    const refLabel = getDocumentReferenceLabel(item);
                    const highestSeverity = getHighestSeverity(item.findings);
                    const isActionable =
                      item.status === 'held' ||
                      item.status === 'pending_approval';

                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-3.5 align-top">
                          <div className="font-mono font-medium text-slate-900">
                            {item.id}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {formatBackendTimestamp(item.created_at)}
                          </div>
                        </td>

                        <td className="max-w-xs px-4 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="neutral">
                              {item.document.kind}
                            </Badge>
                            <span
                              className="truncate font-medium text-slate-900"
                              title={refLabel}
                            >
                              {refLabel}
                            </span>
                          </div>
                          {item.reason ? (
                            <p
                              className="mt-1 truncate text-[11px] text-slate-500"
                              title={item.reason}
                            >
                              {item.reason}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5 text-right align-top font-mono whitespace-nowrap tabular-nums">
                          {item.document.amount ? (
                            <span className="font-medium text-slate-900">
                              {item.document.amount}{' '}
                              {item.document.currency ?? ''}
                            </span>
                          ) : (
                            <span className="font-sans text-slate-400">
                              Not provided
                            </span>
                          )}
                          {item.document.po_amount ? (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              PO: {item.document.po_amount}{' '}
                              {item.document.po_currency ?? ''}
                            </div>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.shortLabel}
                            </Badge>
                            <span className="text-[10px] text-slate-400">
                              Payment: Not Authorized
                            </span>
                          </div>
                        </td>

                        <td className="max-w-xs px-4 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-slate-800 tabular-nums">
                              {item.findings.length}{' '}
                              {item.findings.length === 1
                                ? 'finding'
                                : 'findings'}
                            </span>
                            {highestSeverity ? (
                              <Badge
                                variant={
                                  FINDING_SEVERITY_VARIANT[highestSeverity]
                                }
                              >
                                {highestSeverity.toUpperCase()}
                              </Badge>
                            ) : null}
                            {item.document.vendor_risk &&
                            item.document.vendor_risk !== 'unknown' ? (
                              <Badge
                                variant={
                                  item.document.vendor_risk === 'high'
                                    ? 'danger'
                                    : 'success'
                                }
                              >
                                vendor: {item.document.vendor_risk}
                              </Badge>
                            ) : null}
                            {item.document.payment_details_changed ? (
                              <Badge variant="warning">
                                Bank Changed
                              </Badge>
                            ) : null}
                          </div>

                          {item.findings[0] ? (
                            <p
                              className="mt-1 truncate text-[11px] text-slate-600"
                              title={item.findings[0].message}
                            >
                              <code className="font-mono text-slate-700">
                                {item.findings[0].code}
                              </code>
                              : {item.findings[0].message}
                            </p>
                          ) : (
                            <p className="mt-1 text-[11px] text-slate-400">
                              No finding messages attached
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-3.5 text-right align-top whitespace-nowrap">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isSubmittingDecision}
                              onClick={() => loadWorkflowReport(item.id)}
                              icon={<Eye className="h-3.5 w-3.5" />}
                            >
                              Inspect Report
                            </Button>

                            {isActionable ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={isSubmittingDecision}
                                  onClick={() =>
                                    openDecisionModal(item, 'approve')
                                  }
                                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={isSubmittingDecision}
                                  onClick={() =>
                                    openDecisionModal(item, 'reject')
                                  }
                                  className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                  icon={<XCircle className="h-3.5 w-3.5" />}
                                >
                                  Reject
                                </Button>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Not actionable
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : null}
      </Card>

      {/* Live Workflow Detail Report Modal */}
      <BackendWorkflowReportModal
        workflowId={reportWorkflowId}
        report={report}
        isLoading={isLoadingReport}
        errorMessage={reportError?.message ?? null}
        errorStatusCode={reportError?.statusCode ?? null}
        footerNote="Read-only backend report · Approve or Reject actions are available in the Backend Approval Queue table."
        onClose={handleCloseReport}
        onRetry={() => {
          if (reportWorkflowId) {
            loadWorkflowReport(reportWorkflowId);
          }
        }}
      />

      {/* Approve / Reject Decision Modal */}
      <BackendApprovalDecisionModal
        key={
          decisionTarget
            ? `${decisionTarget.workflow.id}-${decisionTarget.initialDecision}`
            : 'closed'
        }
        workflow={decisionTarget?.workflow ?? null}
        initialDecision={decisionTarget?.initialDecision ?? 'approve'}
        defaultReviewerName={defaultReviewerName}
        isSubmitting={isSubmittingDecision}
        errorMessage={decisionError?.message ?? null}
        errorStatusCode={decisionError?.statusCode ?? null}
        validationDetails={decisionError?.validationDetails ?? []}
        onClose={handleCloseDecisionModal}
        onSubmit={handleSubmitDecision}
      />
    </>
  );
}
