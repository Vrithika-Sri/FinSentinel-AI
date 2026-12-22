import {
  ArrowDownUp,
  ArrowUpDown,
  Eye,
  Filter,
  Search,
  X,
} from 'lucide-react';
import { FRAUD_ALERT_CATEGORIES } from '../../data/mockRiskData';
import { formatShortDate } from '../../services/formatters';
import type {
  FraudAlertCategory,
  FraudAlertRecord,
  FraudAlertStatus,
  FraudRiskTier,
  SortDirection,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

export type FraudAlertSortField =
  | 'detectionDate'
  | 'riskScore'
  | 'severity'
  | 'id';

export interface FraudAlertFilterValues {
  query: string;
  category: 'All' | FraudAlertCategory;
  severity: 'All' | FraudRiskTier;
  status: 'All' | FraudAlertStatus;
  sortBy: FraudAlertSortField;
  sortDirection: SortDirection;
}

const SEVERITY_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

const STATUS_BADGE_MAP: Record<FraudAlertStatus, BadgeVariant> = {
  Open: 'warning',
  Investigating: 'info',
  Escalated: 'danger',
  Resolved: 'success',
};

interface FraudAlertsTableProps {
  alerts: FraudAlertRecord[];
  totalCount: number;
  filters: FraudAlertFilterValues;
  globalSearchQuery?: string;
  onFilterChange: <K extends keyof FraudAlertFilterValues>(
    key: K,
    value: FraudAlertFilterValues[K],
  ) => void;
  onToggleSortColumn: (field: FraudAlertSortField) => void;
  onClearFilters: () => void;
  onInspectAlert: (alert: FraudAlertRecord) => void;
}

export function FraudAlertsTable({
  alerts,
  totalCount,
  filters,
  globalSearchQuery = '',
  onFilterChange,
  onToggleSortColumn,
  onClearFilters,
  onInspectAlert,
}: FraudAlertsTableProps) {
  const hasActiveFilters =
    filters.query !== '' ||
    filters.category !== 'All' ||
    filters.severity !== 'All' ||
    filters.status !== 'All' ||
    globalSearchQuery !== '';

  return (
    <Card>
      <CardHeader
        title="Fraud Alerts Queue"
        subtitle="Prioritized fraud and risk alerts from deterministic screening rules (Sample data)"
        action={
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{alerts.length}</strong> of{' '}
            <strong className="text-slate-800">{totalCount}</strong> alerts
          </span>
        }
      />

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
              placeholder="Search Alert ID, Invoice ID, or Vendor..."
              aria-label="Search fraud alerts"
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
                  e.target.value as 'All' | FraudAlertCategory,
                )
              }
              aria-label="Filter by alert category"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {FRAUD_ALERT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={filters.severity}
              onChange={(e) =>
                onFilterChange(
                  'severity',
                  e.target.value as 'All' | FraudRiskTier,
                )
              }
              aria-label="Filter by alert severity"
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
                  e.target.value as 'All' | FraudAlertStatus,
                )
              }
              aria-label="Filter by alert status"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Investigating">Investigating</option>
              <option value="Escalated">Escalated</option>
              <option value="Resolved">Resolved</option>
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
                onFilterChange('sortBy', e.target.value as FraudAlertSortField)
              }
              aria-label="Sort alerts by field"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="detectionDate">Detection Date</option>
              <option value="riskScore">Risk Score</option>
              <option value="severity">Severity</option>
              <option value="id">Alert ID</option>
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
                  Alert ID
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">Invoice ID</th>
              <th className="px-4 py-3">Vendor Name</th>
              <th className="px-4 py-3">Alert Category</th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('riskScore')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Risk Score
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
              <th className="px-4 py-3">Alert Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {alerts.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-5 py-12 text-center text-slate-500"
                >
                  No fraud alerts match your current search or filter criteria.
                </td>
              </tr>
            ) : (
              alerts.map((alert) => (
                <tr
                  key={alert.id}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-5 py-3.5 font-mono font-semibold whitespace-nowrap text-slate-900">
                    {alert.id}
                  </td>
                  <td className="px-4 py-3.5 font-mono font-medium whitespace-nowrap text-blue-600">
                    {alert.invoiceId}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-900">
                    {alert.vendorName}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {alert.category}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {alert.riskScore}/100
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={SEVERITY_BADGE_MAP[alert.severity]}>
                      {alert.severity}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 tabular-nums">
                    {formatShortDate(alert.detectionDate)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={STATUS_BADGE_MAP[alert.status]} dot>
                      {alert.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onInspectAlert(alert)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                    >
                      <Eye className="h-3.5 w-3.5 text-blue-600" />
                      Inspect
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
