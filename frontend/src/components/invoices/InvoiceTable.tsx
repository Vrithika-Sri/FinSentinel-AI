import { Eye, Filter, Search, X } from 'lucide-react';
import { formatINR, formatShortDate } from '../../services/formatters';
import type {
  ManagedInvoice,
  ManagedInvoiceStatus,
  RiskLevel,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

export interface InvoiceFilterValues {
  invoiceIdQuery: string;
  vendorQuery: string;
  poQuery: string;
  status: 'All' | ManagedInvoiceStatus;
  riskLevel: 'All' | RiskLevel;
  date: string;
}

const STATUS_BADGE_MAP: Record<ManagedInvoiceStatus, BadgeVariant> = {
  Processed: 'success',
  Pending: 'warning',
  Failed: 'danger',
};

const RISK_BADGE_MAP: Record<RiskLevel, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'danger',
};

interface InvoiceTableProps {
  invoices: ManagedInvoice[];
  totalCount: number;
  filters: InvoiceFilterValues;
  globalSearchQuery?: string;
  onFilterChange: <K extends keyof InvoiceFilterValues>(
    key: K,
    value: InvoiceFilterValues[K],
  ) => void;
  onClearFilters: () => void;
  onInspectInvoice: (invoice: ManagedInvoice) => void;
}

export function InvoiceTable({
  invoices,
  totalCount,
  filters,
  globalSearchQuery = '',
  onFilterChange,
  onClearFilters,
  onInspectInvoice,
}: InvoiceTableProps) {
  const hasActiveFilters =
    filters.invoiceIdQuery !== '' ||
    filters.vendorQuery !== '' ||
    filters.poQuery !== '' ||
    filters.status !== 'All' ||
    filters.riskLevel !== 'All' ||
    filters.date !== '' ||
    globalSearchQuery !== '';

  return (
    <Card>
      <CardHeader
        title="Invoice Ledger"
        subtitle="Filter, inspect, and track uploaded and sample vendor invoices"
        action={
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{invoices.length}</strong> of{' '}
            <strong className="text-slate-800">{totalCount}</strong> invoices
          </span>
        }
      />

      {/* Search & Filter Toolbar */}
      <div className="space-y-3 border-b border-slate-100 bg-slate-50/50 px-5 py-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {/* Invoice ID Search */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.invoiceIdQuery}
              onChange={(e) => onFilterChange('invoiceIdQuery', e.target.value)}
              placeholder="Search Invoice ID (e.g. INV-2026-4821)"
              aria-label="Search by Invoice ID"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          {/* Vendor Search */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.vendorQuery}
              onChange={(e) => onFilterChange('vendorQuery', e.target.value)}
              placeholder="Search Vendor name..."
              aria-label="Search by Vendor name"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          {/* PO Number Search */}
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.poQuery}
              onChange={(e) => onFilterChange('poQuery', e.target.value)}
              placeholder="Search PO Number (e.g. PO-90814)"
              aria-label="Search by Purchase Order ID"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filters:
            </span>

            <select
              value={filters.status}
              onChange={(e) =>
                onFilterChange(
                  'status',
                  e.target.value as 'All' | ManagedInvoiceStatus,
                )
              }
              aria-label="Filter by processing status"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Processed">Processed</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>

            <select
              value={filters.riskLevel}
              onChange={(e) =>
                onFilterChange('riskLevel', e.target.value as 'All' | RiskLevel)
              }
              aria-label="Filter by risk level"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Risk Levels</option>
              <option value="Low">Low Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="High">High Risk</option>
            </select>

            <input
              type="date"
              value={filters.date}
              onChange={(e) => onFilterChange('date', e.target.value)}
              aria-label="Filter by invoice date"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            />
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
              <th className="px-5 py-3">Invoice ID</th>
              <th className="px-4 py-3">Vendor Name</th>
              <th className="px-4 py-3">Invoice Date</th>
              <th className="px-4 py-3">Due Date</th>
              <th className="px-4 py-3">PO ID</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Tax Amount</th>
              <th className="px-4 py-3">Risk Score</th>
              <th className="px-4 py-3">Processing Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {invoices.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="px-5 py-12 text-center text-xs text-slate-500"
                >
                  No invoices match the current search or filter criteria.
                </td>
              </tr>
            ) : (
              invoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {invoice.id}
                    </div>
                    {invoice.uploadStatus === 'Uploaded' ? (
                      <span className="mt-0.5 inline-block text-[10px] font-medium text-blue-600">
                        Uploaded file
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="max-w-[230px] truncate font-medium text-slate-900">
                      {invoice.vendor}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {invoice.vendorCategory}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-600 tabular-nums">
                    {formatShortDate(invoice.invoiceDate)}
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-600 tabular-nums">
                    {formatShortDate(invoice.dueDate)}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-slate-700">
                    {invoice.poNumber}
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {formatINR(invoice.totalAmount)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs whitespace-nowrap text-slate-600 tabular-nums">
                    {formatINR(invoice.taxAmount)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Badge variant={RISK_BADGE_MAP[invoice.riskLevel]}>
                        {invoice.riskLevel}
                      </Badge>
                      <span className="text-xs font-medium text-slate-500 tabular-nums">
                        {invoice.riskScore}/100
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge
                      variant={STATUS_BADGE_MAP[invoice.processingStatus]}
                      dot
                    >
                      {invoice.processingStatus}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onInspectInvoice(invoice)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Eye className="h-3.5 w-3.5 text-slate-400" />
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
