import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackendApiError,
  backendWorkflowService,
} from '../../services/backendWorkflowService';
import type {
  BackendWorkflowPage,
  BackendWorkflowStatus,
  BackendWorkflowSummary,
  BackendWorkflowView,
} from '../../types/backend';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import { BackendWorkflowReportModal } from './BackendWorkflowReportModal';
import {
  BACKEND_WORKFLOW_STATUS_OPTIONS,
  WORKFLOW_STATUS_META,
  formatBackendTimestamp,
} from './backendWorkflowDisplay';

interface HistoryQueryState {
  status: 'all' | BackendWorkflowStatus;
  limit: number;
  offset: number;
}

interface RequestErrorState {
  message: string;
  statusCode: number | null;
}

interface BackendWorkflowHistorySectionProps {
  externalRefreshNonce?: number;
}

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

function toErrorState(error: unknown): RequestErrorState {
  if (error instanceof BackendApiError) {
    return {
      message: error.message,
      statusCode: error.statusCode,
    };
  }
  return {
    message:
      error instanceof Error
        ? error.message
        : 'Unable to fetch workflow data from FastAPI.',
    statusCode: null,
  };
}

function getDocumentReferenceLabel(item: BackendWorkflowSummary): string {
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

export function BackendWorkflowHistorySection({
  externalRefreshNonce = 0,
}: BackendWorkflowHistorySectionProps) {
  const [query, setQuery] = useState<HistoryQueryState>({
    status: 'all',
    limit: 10,
    offset: 0,
  });
  const [manualRefreshNonce, setManualRefreshNonce] = useState(0);

  const [historyPage, setHistoryPage] = useState<BackendWorkflowPage | null>(
    null,
  );
  const [completedRequestKey, setCompletedRequestKey] = useState<string | null>(
    null,
  );
  const [historyError, setHistoryError] = useState<
    (RequestErrorState & { key: string }) | null
  >(null);

  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(
    null,
  );
  const [report, setReport] = useState<BackendWorkflowView | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<RequestErrorState | null>(null);

  const historyRequestSeqRef = useRef(0);
  const reportRequestSeqRef = useRef(0);

  const currentRequestKey = `${query.status}|${query.limit}|${query.offset}|${manualRefreshNonce}|${externalRefreshNonce}`;
  const isLoading = completedRequestKey !== currentRequestKey;
  const activeHistoryError =
    historyError?.key === currentRequestKey ? historyError : null;

  useEffect(() => {
    let cancelled = false;
    const requestSeq = historyRequestSeqRef.current + 1;
    historyRequestSeqRef.current = requestSeq;

    backendWorkflowService
      .getWorkflowHistory({
        limit: query.limit,
        offset: query.offset,
        status: query.status === 'all' ? undefined : query.status,
      })
      .then((page) => {
        if (cancelled || historyRequestSeqRef.current !== requestSeq) {
          return;
        }
        setHistoryPage(page);
        setHistoryError(null);
      })
      .catch((error) => {
        if (cancelled || historyRequestSeqRef.current !== requestSeq) {
          return;
        }
        setHistoryError({
          ...toErrorState(error),
          key: currentRequestKey,
        });
      })
      .finally(() => {
        if (cancelled || historyRequestSeqRef.current !== requestSeq) {
          return;
        }
        setCompletedRequestKey(currentRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [query, currentRequestKey]);

  const loadWorkflowReport = useCallback(async (workflowId: string) => {
    const requestSeq = reportRequestSeqRef.current + 1;
    reportRequestSeqRef.current = requestSeq;

    setSelectedWorkflowId(workflowId);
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
      setReportError(toErrorState(error));
    } finally {
      if (reportRequestSeqRef.current === requestSeq) {
        setIsLoadingReport(false);
      }
    }
  }, []);

  const handleCloseReport = useCallback(() => {
    reportRequestSeqRef.current += 1;
    setSelectedWorkflowId(null);
    setReport(null);
    setReportError(null);
    setIsLoadingReport(false);
  }, []);

  const handleStatusChange = (value: string) => {
    setQuery((prev) => ({
      ...prev,
      status: value as 'all' | BackendWorkflowStatus,
      offset: 0,
    }));
  };

  const handleLimitChange = (value: string) => {
    const parsedLimit = Number(value);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      return;
    }
    setQuery((prev) => ({
      ...prev,
      limit: parsedLimit,
      offset: 0,
    }));
  };

  const handleRefresh = () => {
    if (isLoading) {
      return;
    }
    setManualRefreshNonce((prev) => prev + 1);
  };

  const items = historyPage?.items ?? [];
  const total = historyPage?.total ?? 0;
  const activeLimit = historyPage?.limit ?? query.limit;
  const activeOffset = historyPage?.offset ?? query.offset;

  const currentPage =
    total === 0 ? 1 : Math.floor(activeOffset / activeLimit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / activeLimit));
  const rangeStart = items.length === 0 ? 0 : activeOffset + 1;
  const rangeEnd = activeOffset + items.length;

  const hasPreviousPage = activeOffset > 0;
  const hasNextPage =
    historyPage !== null &&
    items.length > 0 &&
    activeOffset + items.length < total;

  return (
    <>
      <Card className="border-indigo-200/80">
        <CardHeader
          title="Backend Workflow History"
          subtitle="Live newest-first workflow records from GET /api/v1/workflows (separate from the Phase 2 Mock Invoice Ledger below)"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo" dot>
                Live API · Port 8001
              </Badge>
              <Button
                variant="secondary"
                size="sm"
                disabled={isLoading}
                onClick={handleRefresh}
                icon={
                  isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )
                }
              >
                {isLoading ? 'Refreshing...' : 'Refresh'}
              </Button>
            </div>
          }
        />

        {/* Filter & Page Size Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              Status Filter:
            </span>

            <select
              aria-label="Filter backend workflows by status"
              value={query.status}
              onChange={(event) => handleStatusChange(event.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {BACKEND_WORKFLOW_STATUS_OPTIONS.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>

            {query.status !== 'all' ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleStatusChange('all')}
              >
                Clear Filter
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <label className="inline-flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                aria-label="Backend workflows per page"
                value={query.limit}
                onChange={(event) => handleLimitChange(event.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <span className="tabular-nums text-slate-500">
              Total: <strong className="text-slate-800">{total}</strong>
            </span>
          </div>
        </div>

        {/* Error Banner */}
        {activeHistoryError ? (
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
                      Failed to Load Backend Workflow History
                    </span>
                    {activeHistoryError.statusCode ? (
                      <Badge variant="danger">
                        HTTP {activeHistoryError.statusCode}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-rose-800">{activeHistoryError.message}</p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={isLoading}
                onClick={handleRefresh}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Retry
              </Button>
            </div>
          </div>
        ) : null}

        {/* History Table */}
        {!activeHistoryError ? (
          <div className="overflow-x-auto">
            {isLoading && historyPage === null ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                <p className="text-xs font-medium text-slate-700">
                  Loading workflow history from FastAPI...
                </p>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-5 py-12 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Server className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900">
                    {query.status === 'all'
                      ? 'No backend workflows recorded yet'
                      : `No workflows found with status "${query.status}"`}
                  </p>
                  <p className="text-xs text-slate-500">
                    {query.status === 'all'
                      ? 'Submit an invoice or expense above to create the first backend workflow record.'
                      : 'Choose All Statuses or submit a new case to populate this filter.'}
                  </p>
                </div>
                {activeOffset > 0 && total > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setQuery((prev) => ({ ...prev, offset: 0 }))
                    }
                  >
                    Back to First Page
                  </Button>
                ) : null}
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">
                      Workflow ID
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Type
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Document Reference
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Created At
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3 text-right">
                      Report
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item) => {
                    const statusMeta = WORKFLOW_STATUS_META[item.status];
                    const refLabel = getDocumentReferenceLabel(item);
                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-3 align-top">
                          <div className="font-mono font-medium text-slate-900">
                            {item.id}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                            corr: {item.correlation_id}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <Badge variant="neutral">
                            {item.document.kind}
                          </Badge>
                        </td>
                        <td className="max-w-xs px-4 py-3 align-top">
                          <p
                            className="truncate font-medium text-slate-800"
                            title={refLabel}
                          >
                            {refLabel}
                          </p>
                          {item.reason ? (
                            <p
                              className="mt-0.5 truncate text-[11px] text-slate-500"
                              title={item.reason}
                            >
                              {item.reason}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-right align-top font-mono whitespace-nowrap tabular-nums">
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
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap text-slate-600">
                          {formatBackendTimestamp(item.created_at)}
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.shortLabel}
                            </Badge>
                            <span className="text-[10px] text-slate-400">
                              Payment: Not Authorized
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right align-top whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => loadWorkflowReport(item.id)}
                            icon={<Eye className="h-3.5 w-3.5" />}
                          >
                            View Details
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : null}

        {/* Pagination Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="tabular-nums">
            Page <strong className="text-slate-900">{currentPage}</strong> of{' '}
            <strong className="text-slate-900">{totalPages}</strong> · Showing{' '}
            <strong className="text-slate-900">{rangeStart}</strong>–
            <strong className="text-slate-900">{rangeEnd}</strong> of{' '}
            <strong className="text-slate-900">{total}</strong> backend workflows
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={isLoading || !hasPreviousPage}
              onClick={() =>
                setQuery((prev) => ({
                  ...prev,
                  offset: Math.max(0, activeOffset - activeLimit),
                }))
              }
              icon={<ChevronLeft className="h-3.5 w-3.5" />}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isLoading || !hasNextPage}
              onClick={() =>
                setQuery((prev) => ({
                  ...prev,
                  offset: activeOffset + activeLimit,
                }))
              }
              icon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <BackendWorkflowReportModal
        workflowId={selectedWorkflowId}
        report={report}
        isLoading={isLoadingReport}
        errorMessage={reportError?.message ?? null}
        errorStatusCode={reportError?.statusCode ?? null}
        onClose={handleCloseReport}
        onRetry={() => {
          if (selectedWorkflowId) {
            loadWorkflowReport(selectedWorkflowId);
          }
        }}
      />
    </>
  );
}
