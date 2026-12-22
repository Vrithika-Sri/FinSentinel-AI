import {
  ArrowUpRight,
  Eye,
  Filter,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatINR, formatShortDate } from '../../services/formatters';
import type {
  InvoiceRecord,
  InvoiceStatus,
  RiskLevel,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';

interface RecentInvoicesTableProps {
  invoices: InvoiceRecord[];
  globalSearchQuery?: string;
}

const STATUS_BADGE_MAP: Record<InvoiceStatus, BadgeVariant> = {
  Processed: 'success',
  Pending: 'warning',
  Exception: 'indigo',
  Rejected: 'danger',
};

const RISK_BADGE_MAP: Record<RiskLevel, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'danger',
};

export function RecentInvoicesTable({
  invoices,
  globalSearchQuery = '',
}: RecentInvoicesTableProps) {
  const navigate = useNavigate();
  const [tableSearch, setTableSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null,
  );

  const effectiveQuery = (tableSearch || globalSearchQuery).trim().toLowerCase();

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const matchesStatus =
        statusFilter === 'All' || invoice.status === statusFilter;
      const matchesRisk =
        riskFilter === 'All' || invoice.riskLevel === riskFilter;
      const matchesQuery =
        !effectiveQuery ||
        invoice.id.toLowerCase().includes(effectiveQuery) ||
        invoice.vendor.toLowerCase().includes(effectiveQuery) ||
        invoice.poNumber.toLowerCase().includes(effectiveQuery);
      return matchesStatus && matchesRisk && matchesQuery;
    });
  }, [invoices, statusFilter, riskFilter, effectiveQuery]);

  const hasActiveFilters =
    tableSearch !== '' || statusFilter !== 'All' || riskFilter !== 'All';

  const resetFilters = () => {
    setTableSearch('');
    setStatusFilter('All');
    setRiskFilter('All');
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Recent Invoice Activity"
          subtitle="Latest vendor submissions screened for compliance, duplicates, and risk"
          action={
            <button
              type="button"
              onClick={() => navigate('/invoices')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View all invoices
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          }
        />

        {/* Filter & Search Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/40 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filter by invoice ID, vendor, PO..."
              aria-label="Filter recent invoices"
              className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filters:</span>
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | InvoiceStatus)
              }
              aria-label="Filter by invoice status"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Processed">Processed</option>
              <option value="Pending">Pending</option>
              <option value="Exception">Exception</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={riskFilter}
              onChange={(e) =>
                setRiskFilter(e.target.value as 'All' | RiskLevel)
              }
              aria-label="Filter by risk level"
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Risk Levels</option>
              <option value="Low">Low Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="High">High Risk</option>
            </select>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            ) : null}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Invoice ID</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Risk Score</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-xs text-slate-500"
                  >
                    No invoices match the current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {invoice.id}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {invoice.poNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {invoice.vendor}
                      </div>
                      <div className="text-xs text-slate-500">
                        {invoice.vendorCategory}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-600 tabular-nums">
                      {formatShortDate(invoice.date)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                      {formatINR(invoice.amount)}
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
                      <Badge variant={STATUS_BADGE_MAP[invoice.status]} dot>
                        {invoice.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(invoice)}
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

        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-700">{filteredInvoices.length}</strong> of{' '}
            <strong className="text-slate-700">{invoices.length}</strong> recent invoices
          </span>
          {globalSearchQuery && !tableSearch ? (
            <span className="text-blue-600">
              Filtered by global search: &ldquo;{globalSearchQuery}&rdquo;
            </span>
          ) : null}
        </div>
      </Card>

      {/* Slide-over Invoice Quick Inspection Drawer */}
      {selectedInvoice ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/30 backdrop-blur-[1px]"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Invoice ${selectedInvoice.id} details`}
            className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-600">
                  {selectedInvoice.id}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {selectedInvoice.vendor}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice drawer"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="flex items-center gap-2">
                <Badge variant={STATUS_BADGE_MAP[selectedInvoice.status]} dot>
                  {selectedInvoice.status}
                </Badge>
                <Badge variant={RISK_BADGE_MAP[selectedInvoice.riskLevel]}>
                  {selectedInvoice.riskLevel} Risk ({selectedInvoice.riskScore}/100)
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <div>
                  <span className="text-slate-500">Invoice Amount</span>
                  <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                    {formatINR(selectedInvoice.amount)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">PO Reference</span>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                    {selectedInvoice.poNumber}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Submitted Date</span>
                  <p className="mt-1 font-medium text-slate-800">
                    {formatShortDate(selectedInvoice.date)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Category</span>
                  <p className="mt-1 font-medium text-slate-800">
                    {selectedInvoice.vendorCategory}
                  </p>
                </div>
              </div>

              {selectedInvoice.exceptionReason ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-xs font-semibold text-amber-900">
                    Screening Note / Exception Flag
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    {selectedInvoice.exceptionReason}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <p className="text-xs font-semibold text-emerald-900">
                    3-Way Match Verified
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                    PO, GRN, and tax fields passed automated validation checks.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedInvoice(null);
                  navigate('/exceptions');
                }}
              >
                Open Exceptions
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setSelectedInvoice(null);
                  navigate('/approvals');
                }}
              >
                Go to Approvals
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
