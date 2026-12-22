import {
  AlertTriangle,
  ArrowDownUp,
  ArrowUpDown,
  Eye,
  Filter,
  Search,
  X,
} from 'lucide-react';
import { isApprovalOverdue } from '../../services/financeService';
import { formatINR, formatShortDate } from '../../services/formatters';
import type {
  ApprovalLevel,
  ApprovalRecord,
  ApprovalStatus,
  ApproverRole,
  ExceptionRecord,
  FraudRiskTier,
  InvoiceRiskAssessment,
  SortDirection,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

export type ApprovalQueueTab =
  | 'all'
  | 'pending'
  | 'mine'
  | 'approved'
  | 'rejected'
  | 'overdue'
  | 'high-risk';

export type ApprovalSortField = 'invoiceAmount' | 'submittedDate' | 'dueDate';

export interface ApprovalFilterValues {
  query: string;
  status: 'All' | ApprovalStatus;
  level: 'All' | ApprovalLevel;
  riskTier: 'All' | FraudRiskTier;
  sortBy: ApprovalSortField;
  sortDirection: SortDirection;
}

const APPROVAL_STATUS_BADGE: Record<ApprovalStatus, BadgeVariant> = {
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

const COMPACT_LEVEL_LABELS: Record<ApprovalLevel, string> = {
  'Level 1: Department Manager': 'L1 · Dept Manager',
  'Level 2: Finance Controller': 'L2 · Controller',
  'Level 3: CFO': 'L3 · CFO',
};

interface ApprovalQueueTableProps {
  approvals: ApprovalRecord[];
  allApprovalsCount: number;
  activeTab: ApprovalQueueTab;
  activeRole: ApproverRole;
  tabCounts: Record<ApprovalQueueTab, number>;
  filters: ApprovalFilterValues;
  globalSearchQuery?: string;
  riskByInvoiceId: Map<string, InvoiceRiskAssessment>;
  exceptionsByInvoiceId: Map<string, ExceptionRecord[]>;
  onTabChange: (tab: ApprovalQueueTab) => void;
  onFilterChange: <K extends keyof ApprovalFilterValues>(
    key: K,
    value: ApprovalFilterValues[K],
  ) => void;
  onToggleSortColumn: (field: ApprovalSortField) => void;
  onClearFilters: () => void;
  onInspectInvoice: (invoiceId: string) => void;
  onReviewApproval: (approval: ApprovalRecord) => void;
}

export function ApprovalQueueTable({
  approvals,
  allApprovalsCount,
  activeTab,
  activeRole,
  tabCounts,
  filters,
  globalSearchQuery = '',
  riskByInvoiceId,
  exceptionsByInvoiceId,
  onTabChange,
  onFilterChange,
  onToggleSortColumn,
  onClearFilters,
  onInspectInvoice,
  onReviewApproval,
}: ApprovalQueueTableProps) {
  const tabs: { id: ApprovalQueueTab; label: string }[] = [
    { id: 'all', label: 'All Approvals' },
    { id: 'pending', label: 'Pending' },
    { id: 'mine', label: 'Awaiting My Approval' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
    { id: 'overdue', label: 'Overdue' },
    { id: 'high-risk', label: 'High Risk' },
  ];

  const hasActiveFilters =
    filters.query !== '' ||
    filters.status !== 'All' ||
    filters.level !== 'All' ||
    filters.riskTier !== 'All' ||
    globalSearchQuery !== '' ||
    activeTab !== 'all';

  return (
    <Card>
      <CardHeader
        title="Approval Queues"
        subtitle={`Multi-level invoice authorization queue · Active simulator role: ${activeRole}`}
        action={
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{approvals.length}</strong> of{' '}
            <strong className="text-slate-800">{allApprovalsCount}</strong> approvals
          </span>
        }
      />

      {/* Queue Tabs */}
      <div className="border-b border-slate-200 bg-white px-5 pt-3">
        <div
          role="tablist"
          aria-label="Approval queues"
          className="flex flex-wrap gap-1"
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    isSelected
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tabCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="space-y-3 border-b border-slate-100 bg-slate-50/50 px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => onFilterChange('query', e.target.value)}
              placeholder="Search Approval ID, Invoice ID, or Vendor..."
              aria-label="Search approvals"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filter:
            </span>

            <select
              value={filters.status}
              onChange={(e) =>
                onFilterChange(
                  'status',
                  e.target.value as 'All' | ApprovalStatus,
                )
              }
              aria-label="Filter by approval status"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Escalated">Escalated</option>
              <option value="Changes Requested">Changes Requested</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={filters.level}
              onChange={(e) =>
                onFilterChange(
                  'level',
                  e.target.value as 'All' | ApprovalLevel,
                )
              }
              aria-label="Filter by approval level"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Approval Levels</option>
              <option value="Level 1: Department Manager">
                Level 1: Department Manager
              </option>
              <option value="Level 2: Finance Controller">
                Level 2: Finance Controller
              </option>
              <option value="Level 3: CFO">Level 3: CFO</option>
            </select>

            <select
              value={filters.riskTier}
              onChange={(e) =>
                onFilterChange(
                  'riskTier',
                  e.target.value as 'All' | FraudRiskTier,
                )
              }
              aria-label="Filter by risk category"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Risk Categories</option>
              <option value="Low">Low Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="High">High Risk</option>
              <option value="Critical">Critical Risk</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              Sort by:
            </span>

            <select
              value={filters.sortBy}
              onChange={(e) =>
                onFilterChange('sortBy', e.target.value as ApprovalSortField)
              }
              aria-label="Sort approvals by field"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="dueDate">Due Date</option>
              <option value="submittedDate">Submission Date</option>
              <option value="invoiceAmount">Invoice Amount</option>
            </select>

            <button
              type="button"
              onClick={() =>
                onFilterChange(
                  'sortDirection',
                  filters.sortDirection === 'desc' ? 'asc' : 'desc',
                )
              }
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-slate-400" />
              {filters.sortDirection === 'desc' ? 'Descending' : 'Ascending'}
            </button>
          </div>

          <div className="flex items-center gap-3">
            {globalSearchQuery ? (
              <span className="text-xs text-blue-600">
                Topbar search: &ldquo;{globalSearchQuery}&rdquo;
              </span>
            ) : null}
            <button
              type="button"
              disabled={!hasActiveFilters}
              onClick={onClearFilters}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <X className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 pr-2.5 pl-4">Approval ID</th>
              <th className="px-2.5 py-3">Invoice ID</th>
              <th className="px-2.5 py-3">Vendor</th>
              <th className="px-2.5 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('invoiceAmount')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Amount
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-2.5 py-3">Risk &amp; Exceptions</th>
              <th className="px-2.5 py-3">Approval Level</th>
              <th className="px-2.5 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('dueDate')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                  title="Sort by Due Date (use Sort menu for Submission Date)"
                >
                  Due / Sub.
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-2.5 py-3">Status</th>
              <th className="py-3 pr-4 pl-2.5 text-right">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {approvals.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-5 py-12 text-center text-slate-500"
                >
                  No approval records match the active queue tab and filters.
                </td>
              </tr>
            ) : (
              approvals.map((record) => {
                const risk = riskByInvoiceId.get(record.invoiceId);
                const linkedExceptions =
                  exceptionsByInvoiceId.get(record.invoiceId) ?? [];
                const overdue = isApprovalOverdue(record);
                const isHighOrCriticalRisk =
                  risk && (risk.tier === 'High' || risk.tier === 'Critical');

                const primaryException = linkedExceptions[0];
                const exceptionSummaryTooltip =
                  linkedExceptions.length > 0
                    ? linkedExceptions
                        .map(
                          (exc) =>
                            `${exc.id}: ${exc.category} (${exc.severity} · ${exc.resolutionStatus})`,
                        )
                        .join('\n')
                    : 'No linked exceptions';

                const exceptionTextTone = !primaryException
                  ? 'text-slate-400'
                  : primaryException.resolutionStatus === 'Resolved'
                    ? 'text-emerald-700'
                    : primaryException.resolutionStatus === 'Rejected'
                      ? 'text-rose-700'
                      : primaryException.resolutionStatus === 'Under Review'
                        ? 'text-blue-700'
                        : 'text-amber-700';

                return (
                  <tr
                    key={record.id}
                    className={`transition-colors ${
                      overdue
                        ? 'bg-rose-50/45 hover:bg-rose-50/75'
                        : isHighOrCriticalRisk
                          ? 'bg-amber-50/35 hover:bg-amber-50/60'
                          : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 pr-2.5 pl-4 align-top whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">
                        {record.id}
                      </div>
                      {overdue ? (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600">
                          <AlertTriangle className="h-3 w-3" />
                          Overdue
                        </span>
                      ) : null}
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectInvoice(record.invoiceId)}
                        title={`Inspect invoice ${record.invoiceId}`}
                        className="cursor-pointer font-mono font-semibold text-blue-600 underline decoration-blue-600/30 underline-offset-2 hover:text-blue-700"
                      >
                        {record.invoiceId}
                      </button>
                    </td>

                    <td className="max-w-[175px] px-2.5 py-3 align-top">
                      <div
                        className="truncate font-medium text-slate-900"
                        title={record.vendorName}
                      >
                        {record.vendorName}
                      </div>
                      <div
                        className="truncate text-[11px] text-slate-500"
                        title={record.department}
                      >
                        {record.department}
                      </div>
                    </td>

                    <td className="px-2.5 py-3 text-right align-top font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                      {formatINR(record.invoiceAmount)}
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      {risk ? (
                        <div className="flex items-center gap-1.5">
                          <Badge variant={RISK_TIER_BADGE[risk.tier]}>
                            {risk.tier}
                          </Badge>
                          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {risk.score}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="neutral">N/A</Badge>
                      )}
                      <div
                        className={`mt-1 truncate text-[11px] font-medium ${exceptionTextTone}`}
                        title={exceptionSummaryTooltip}
                      >
                        {primaryException
                          ? `Exc: ${primaryException.resolutionStatus}${
                              linkedExceptions.length > 1
                                ? ` (+${linkedExceptions.length - 1})`
                                : ''
                            }`
                          : 'No exceptions'}
                      </div>
                    </td>

                    <td className="max-w-[145px] px-2.5 py-3 align-top">
                      <div
                        className="truncate font-medium text-slate-800"
                        title={record.currentLevel}
                      >
                        {COMPACT_LEVEL_LABELS[record.currentLevel]}
                      </div>
                      <div
                        className="mt-0.5 truncate text-[11px] text-slate-500"
                        title={`Assigned to: ${record.assignedTo}`}
                      >
                        {record.assignedTo}
                      </div>
                    </td>

                    <td
                      className="px-2.5 py-3 align-top whitespace-nowrap tabular-nums"
                      title={`Due: ${formatShortDate(record.dueDate)} · Submitted: ${formatShortDate(record.submittedDate)}`}
                    >
                      <div
                        className={
                          overdue
                            ? 'font-semibold text-rose-700'
                            : 'font-medium text-slate-800'
                        }
                      >
                        {formatShortDate(record.dueDate)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Sub: {formatShortDate(record.submittedDate)}
                      </div>
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      <Badge variant={APPROVAL_STATUS_BADGE[record.status]} dot>
                        {record.status}
                      </Badge>
                    </td>

                    <td className="py-3 pr-4 pl-2.5 text-right align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onReviewApproval(record)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                      >
                        <Eye className="h-3.5 w-3.5 text-blue-600" />
                        Review
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
