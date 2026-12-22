import {
  ArrowDownUp,
  ArrowUpDown,
  Filter,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { EXCEPTION_CATEGORIES } from '../../data/mockExceptionsData';
import { formatINR, formatShortDate } from '../../services/formatters';
import type {
  ExceptionCategory,
  ExceptionRecord,
  ExceptionResolutionStatus,
  ExceptionSeverity,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

export type ExceptionSortField =
  | 'detectionDate'
  | 'financialImpact'
  | 'severity'
  | 'id';

export type SortDirection = 'asc' | 'desc';

export interface ExceptionFilterValues {
  query: string;
  category: 'All' | ExceptionCategory;
  severity: 'All' | ExceptionSeverity;
  status: 'All' | ExceptionResolutionStatus;
  sortBy: ExceptionSortField;
  sortDirection: SortDirection;
}

const SEVERITY_BADGE_MAP: Record<ExceptionSeverity, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'indigo',
  Low: 'info',
};

const STATUS_BADGE_MAP: Record<ExceptionResolutionStatus, BadgeVariant> = {
  Open: 'warning',
  'Under Review': 'info',
  Resolved: 'success',
  Rejected: 'danger',
};

interface ExceptionsTableProps {
  exceptions: ExceptionRecord[];
  totalCount: number;
  filters: ExceptionFilterValues;
  globalSearchQuery?: string;
  onFilterChange: <K extends keyof ExceptionFilterValues>(
    key: K,
    value: ExceptionFilterValues[K],
  ) => void;
  onToggleSortColumn: (field: ExceptionSortField) => void;
  onClearFilters: () => void;
  onInvestigate: (exception: ExceptionRecord) => void;
}

export function ExceptionsTable({
  exceptions,
  totalCount,
  filters,
  globalSearchQuery = '',
  onFilterChange,
  onToggleSortColumn,
  onClearFilters,
  onInvestigate,
}: ExceptionsTableProps) {
  const hasActiveFilters =
    filters.query !== '' ||
    filters.category !== 'All' ||
    filters.severity !== 'All' ||
    filters.status !== 'All' ||
    globalSearchQuery !== '';

  return (
    <Card>
      <CardHeader
        title="Exception Resolution Queue"
        subtitle="Inspect flagged variances, duplicate risks, and policy exceptions (Sample dataset)"
        action={
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{exceptions.length}</strong> of{' '}
            <strong className="text-slate-800">{totalCount}</strong> exceptions
          </span>
        }
      />

      {/* Search, Filter & Sort Controls */}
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
              placeholder="Search Exception ID, Invoice ID, or Vendor..."
              aria-label="Search by exception ID, invoice ID, or vendor"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filter:
            </span>

            <select
              value={filters.category}
              onChange={(e) =>
                onFilterChange(
                  'category',
                  e.target.value as 'All' | ExceptionCategory,
                )
              }
              aria-label="Filter by exception category"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {EXCEPTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={filters.severity}
              onChange={(e) =>
                onFilterChange(
                  'severity',
                  e.target.value as 'All' | ExceptionSeverity,
                )
              }
              aria-label="Filter by severity"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) =>
                onFilterChange(
                  'status',
                  e.target.value as 'All' | ExceptionResolutionStatus,
                )
              }
              aria-label="Filter by resolution status"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Under Review">Under Review</option>
              <option value="Resolved">Resolved</option>
              <option value="Rejected">Rejected</option>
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
                onFilterChange('sortBy', e.target.value as ExceptionSortField)
              }
              aria-label="Sort exceptions by field"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="detectionDate">Detection Date</option>
              <option value="financialImpact">Financial Impact</option>
              <option value="severity">Severity</option>
              <option value="id">Exception ID</option>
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
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('id')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Exception ID
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">Invoice ID</th>
              <th className="px-4 py-3">Vendor Name</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('financialImpact')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Financial Impact
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('severity')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Severity
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('detectionDate')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Detection Date
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">Resolution Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-sm">
            {exceptions.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="px-5 py-12 text-center text-xs text-slate-500"
                >
                  No exceptions match your current search or filter selection.
                </td>
              </tr>
            ) : (
              exceptions.map((exc) => (
                <tr
                  key={exc.id}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold whitespace-nowrap text-slate-900">
                    {exc.id}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs font-medium whitespace-nowrap text-blue-600">
                    {exc.invoiceId}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="max-w-[180px] truncate text-xs font-medium text-slate-900">
                      {exc.vendorName}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {exc.category}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <p
                      className="max-w-[240px] truncate text-xs text-slate-600"
                      title={exc.description}
                    >
                      {exc.description}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {formatINR(exc.financialImpact)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={SEVERITY_BADGE_MAP[exc.severity]}>
                      {exc.severity}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-600 tabular-nums">
                    {formatShortDate(exc.detectionDate)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={STATUS_BADGE_MAP[exc.resolutionStatus]} dot>
                      {exc.resolutionStatus}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onInvestigate(exc)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                      Investigate
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
