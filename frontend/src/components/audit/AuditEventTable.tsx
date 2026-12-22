import {
  ArrowDownUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileJson,
  Filter,
  Search,
  X,
} from 'lucide-react';
import {
  AUDIT_MODULES,
  AUDIT_SEVERITIES,
} from '../../data/mockAuditData';
import { formatDateTime } from '../../services/formatters';
import type {
  AuditActorType,
  AuditEvent,
  AuditEventStatus,
  AuditModule,
  AuditSeverity,
  SortDirection,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';

export type AuditSortField = 'timestamp' | 'severity' | 'actorName';

export interface AuditFilterValues {
  query: string;
  module: 'All' | AuditModule;
  actorType: 'All' | AuditActorType;
  severity: 'All' | AuditSeverity;
  status: 'All' | AuditEventStatus;
  startDate: string;
  endDate: string;
  sortBy: AuditSortField;
  sortDirection: SortDirection;
}

const SEVERITY_BADGE_MAP: Record<AuditSeverity, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'indigo',
  Low: 'info',
  Informational: 'neutral',
};

const STATUS_BADGE_MAP: Record<AuditEventStatus, BadgeVariant> = {
  Success: 'success',
  Failed: 'danger',
  Pending: 'warning',
};

const PAGE_SIZE = 10;

interface AuditEventTableProps {
  filteredEvents: AuditEvent[];
  totalVisibleCount: number;
  currentPage: number;
  filters: AuditFilterValues;
  globalSearchQuery?: string;
  onPageChange: (page: number) => void;
  onFilterChange: <K extends keyof AuditFilterValues>(
    key: K,
    value: AuditFilterValues[K],
  ) => void;
  onToggleSortColumn: (field: AuditSortField) => void;
  onClearFilters: () => void;
  onSelectEvent: (event: AuditEvent) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

export function AuditEventTable({
  filteredEvents,
  totalVisibleCount,
  currentPage,
  filters,
  globalSearchQuery = '',
  onPageChange,
  onFilterChange,
  onToggleSortColumn,
  onClearFilters,
  onSelectEvent,
  onExportCsv,
  onExportJson,
}: AuditEventTableProps) {
  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageEvents = filteredEvents.slice(startIndex, startIndex + PAGE_SIZE);

  const hasActiveFilters =
    filters.query !== '' ||
    filters.module !== 'All' ||
    filters.actorType !== 'All' ||
    filters.severity !== 'All' ||
    filters.status !== 'All' ||
    filters.startDate !== '' ||
    filters.endDate !== '' ||
    globalSearchQuery !== '';

  return (
    <Card>
      <CardHeader
        title="Centralized Audit Event Ledger"
        subtitle="Cross-phase activity records (showing both seeded history and live session actions)"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={filteredEvents.length === 0}
              icon={<Download className="h-3.5 w-3.5 text-blue-600" />}
              onClick={onExportCsv}
            >
              Export CSV ({filteredEvents.length})
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={filteredEvents.length === 0}
              icon={<FileJson className="h-3.5 w-3.5 text-indigo-600" />}
              onClick={onExportJson}
            >
              Export JSON ({filteredEvents.length})
            </Button>
          </div>
        }
      />

      {/* Search, Filter & Sort Toolbar */}
      <div className="space-y-3 border-b border-slate-100 bg-slate-50/50 px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => onFilterChange('query', e.target.value)}
              placeholder="Search Event ID, Actor, Invoice ID, Entity ID, or Action..."
              aria-label="Search audit events"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filters:
            </span>

            <select
              value={filters.module}
              onChange={(e) =>
                onFilterChange('module', e.target.value as 'All' | AuditModule)
              }
              aria-label="Filter by module"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Modules</option>
              {AUDIT_MODULES.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </select>

            <select
              value={filters.actorType}
              onChange={(e) =>
                onFilterChange(
                  'actorType',
                  e.target.value as 'All' | AuditActorType,
                )
              }
              aria-label="Filter by actor type"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Actor Types</option>
              <option value="User">User</option>
              <option value="System">System</option>
              <option value="AI Agent">AI Agent</option>
            </select>

            <select
              value={filters.severity}
              onChange={(e) =>
                onFilterChange(
                  'severity',
                  e.target.value as 'All' | AuditSeverity,
                )
              }
              aria-label="Filter by severity"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Severities</option>
              {AUDIT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>

            <select
              value={filters.status}
              onChange={(e) =>
                onFilterChange(
                  'status',
                  e.target.value as 'All' | AuditEventStatus,
                )
              }
              aria-label="Filter by event status"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Success">Success</option>
              <option value="Failed">Failed</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
        </div>

        {/* Date Range + Sort + Clear */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">
              Date range:
            </span>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => onFilterChange('startDate', e.target.value)}
              aria-label="Filter start date"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => onFilterChange('endDate', e.target.value)}
              aria-label="Filter end date"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            />

            <span className="ml-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              Sort:
            </span>

            <select
              value={filters.sortBy}
              onChange={(e) =>
                onFilterChange('sortBy', e.target.value as AuditSortField)
              }
              aria-label="Sort audit events by field"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="timestamp">Timestamp</option>
              <option value="severity">Severity</option>
              <option value="actorName">Actor</option>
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
              Clear All Filters
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 pr-2.5 pl-4">Event ID</th>
              <th className="px-2.5 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('timestamp')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Timestamp
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-2.5 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('actorName')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Actor
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-2.5 py-3">Role</th>
              <th className="px-2.5 py-3">Module</th>
              <th className="px-2.5 py-3">Action</th>
              <th className="px-2.5 py-3">Entity ID</th>
              <th className="px-2.5 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSortColumn('severity')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800"
                >
                  Severity
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-2.5 py-3">Status</th>
              <th className="py-3 pr-4 pl-2.5 text-right">Details</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {pageEvents.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="px-5 py-12 text-center text-slate-500"
                >
                  No audit events match the current search, role visibility, or
                  filter selection.
                </td>
              </tr>
            ) : (
              pageEvents.map((event) => {
                const isCritical = event.severity === 'Critical';
                const isHigh = event.severity === 'High';

                return (
                  <tr
                    key={event.id}
                    className={`transition-colors ${
                      isCritical
                        ? 'bg-rose-50/45 hover:bg-rose-50/75'
                        : isHigh
                          ? 'bg-amber-50/35 hover:bg-amber-50/60'
                          : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 pr-2.5 pl-4 align-top whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">
                        {event.id}
                      </div>
                      <span
                        className={`mt-0.5 inline-block text-[10px] font-semibold ${
                          event.origin === 'Live Session'
                            ? 'text-blue-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {event.origin}
                      </span>
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateTime(event.timestamp)}
                    </td>

                    <td className="max-w-[150px] px-2.5 py-3 align-top">
                      <div
                        className="truncate font-medium text-slate-900"
                        title={event.actorName}
                      >
                        {event.actorName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {event.actorType}
                      </div>
                    </td>

                    <td className="max-w-[130px] px-2.5 py-3 align-top">
                      <span
                        className="block truncate text-slate-700"
                        title={event.actorRole}
                      >
                        {event.actorRole}
                      </span>
                    </td>

                    <td className="max-w-[140px] px-2.5 py-3 align-top">
                      <span
                        className="block truncate font-medium text-slate-700"
                        title={event.module}
                      >
                        {event.module}
                      </span>
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {event.action}
                      </span>
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      <div
                        className="font-mono font-semibold text-blue-600"
                        title={`${event.entityType}: ${event.entityId}`}
                      >
                        {event.entityId}
                      </div>
                      {event.invoiceId && event.invoiceId !== event.entityId ? (
                        <div className="font-mono text-[10px] text-slate-400">
                          {event.invoiceId}
                        </div>
                      ) : null}
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      <Badge variant={SEVERITY_BADGE_MAP[event.severity]}>
                        {event.severity}
                      </Badge>
                    </td>

                    <td className="px-2.5 py-3 align-top whitespace-nowrap">
                      <Badge variant={STATUS_BADGE_MAP[event.status]} dot>
                        {event.status}
                      </Badge>
                    </td>

                    <td className="py-3 pr-4 pl-2.5 text-right align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(event)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                      >
                        <Eye className="h-3.5 w-3.5 text-blue-600" />
                        View
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:flex-row">
        <span className="tabular-nums">
          Showing{' '}
          <strong className="text-slate-800">
            {filteredEvents.length === 0 ? 0 : startIndex + 1}–
            {Math.min(startIndex + PAGE_SIZE, filteredEvents.length)}
          </strong>{' '}
          of <strong className="text-slate-800">{filteredEvents.length}</strong>{' '}
          filtered events ({totalVisibleCount} visible to active role)
        </span>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={safePage <= 1}
            icon={<ChevronLeft className="h-3.5 w-3.5" />}
            onClick={() => onPageChange(safePage - 1)}
          >
            Previous
          </Button>
          <span className="px-2 font-medium text-slate-700 tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
          >
            <span className="inline-flex items-center gap-1">
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </Button>
        </div>
      </div>
    </Card>
  );
}
