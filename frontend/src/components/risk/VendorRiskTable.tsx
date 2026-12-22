import { Building2, Eye, X } from 'lucide-react';
import { useState } from 'react';
import { formatINR, formatShortDate } from '../../services/formatters';
import type { FraudRiskTier, VendorRiskProfile } from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';

const TIER_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

interface VendorRiskTableProps {
  vendors: VendorRiskProfile[];
}

export function VendorRiskTable({ vendors }: VendorRiskTableProps) {
  const [selectedVendor, setSelectedVendor] =
    useState<VendorRiskProfile | null>(null);

  return (
    <>
      <Card>
        <CardHeader
          title="Vendor Risk Analysis"
          subtitle="Composite vendor exposure across billing history, GSTIN hygiene, and exception count"
          action={
            <Badge variant="neutral">
              <Building2 className="h-3 w-3" />
              {vendors.length} Sample Vendors
            </Badge>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Vendor Name</th>
                <th className="px-4 py-3">GSTIN</th>
                <th className="px-4 py-3 text-right">Total Invoices</th>
                <th className="px-4 py-3 text-right">Total Value</th>
                <th className="px-4 py-3 text-right">Risk Score</th>
                <th className="px-4 py-3 text-right">Exceptions</th>
                <th className="px-4 py-3">Classification</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {vendors.map((vendor) => (
                <tr
                  key={vendor.id}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {vendor.vendorName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {vendor.category}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono whitespace-nowrap text-slate-700">
                    {vendor.gstin}
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium text-slate-800 tabular-nums">
                    {vendor.totalInvoices}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {formatINR(vendor.totalInvoiceValue)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {vendor.riskScore}/100
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium text-slate-700 tabular-nums">
                    {vendor.associatedExceptions}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={TIER_BADGE_MAP[vendor.riskTier]}>
                      {vendor.riskTier}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedVendor(vendor)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Eye className="h-3.5 w-3.5 text-slate-400" />
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Vendor Detail Drawer */}
      {selectedVendor ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
          onClick={() => setSelectedVendor(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Vendor risk profile for ${selectedVendor.vendorName}`}
            className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-600">
                    {selectedVendor.id}
                  </span>
                  <Badge variant={TIER_BADGE_MAP[selectedVendor.riskTier]}>
                    {selectedVendor.riskTier} Risk ({selectedVendor.riskScore}/100)
                  </Badge>
                </div>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  {selectedVendor.vendorName}
                </h3>
                <p className="mt-0.5 font-mono text-xs text-slate-500">
                  GSTIN: {selectedVendor.gstin}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVendor(null)}
                aria-label="Close vendor detail drawer"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <div>
                  <span className="text-slate-500">Total Value</span>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {formatINR(selectedVendor.totalInvoiceValue)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Avg. Invoice Value</span>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {formatINR(selectedVendor.averageInvoiceValue)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Associated Exceptions</span>
                  <p className="mt-0.5 font-semibold text-slate-800 tabular-nums">
                    {selectedVendor.associatedExceptions}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Master Verification</span>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {selectedVendor.bankVerificationNote}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Risk Indicators
                </h4>
                <ul className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                  {selectedVendor.riskIndicators.map((indicator) => (
                    <li
                      key={indicator}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                      <span>{indicator}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Related Sample Invoices
                </h4>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {selectedVendor.relatedInvoices.map((inv) => (
                    <div
                      key={inv.invoiceId}
                      className="flex items-center justify-between px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-mono font-semibold text-blue-600">
                          {inv.invoiceId}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatShortDate(inv.date)} · {inv.status}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {formatINR(inv.amount)}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Score: {inv.riskScore}/100
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedVendor(null)}
              >
                Close Vendor Profile
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
