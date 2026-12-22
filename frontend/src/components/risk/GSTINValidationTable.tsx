import { BadgeCheck, Info } from 'lucide-react';
import type {
  FraudRiskTier,
  GstinValidationRecord,
  GstinValidationStatus,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

const STATUS_BADGE_MAP: Record<GstinValidationStatus, BadgeVariant> = {
  'Valid Format': 'success',
  'Invalid Format': 'danger',
  'Vendor GSTIN Mismatch': 'danger',
  'Inconsistent GSTIN': 'warning',
};

const TIER_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

interface GSTINValidationTableProps {
  records: GstinValidationRecord[];
}

export function GSTINValidationTable({ records }: GSTINValidationTableProps) {
  return (
    <Card>
      <CardHeader
        title="GSTIN Verification Flags (Local Format & Consistency Check)"
        subtitle="Deterministic syntax and ERP sample-data GSTIN consistency screening"
        action={
          <Badge variant="neutral">
            <BadgeCheck className="h-3 w-3" />
            Offline Rule Check
          </Badge>
        }
      />

      <div className="border-b border-slate-100 bg-amber-50/60 px-5 py-2.5 text-[11px] text-amber-900">
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          Local simulation only: Checks 15-character Indian GSTIN syntax and
          consistency against sample ERP records. Live GST portal verification
          is not connected.
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3">Vendor Name</th>
              <th className="px-4 py-3">Submitted GSTIN</th>
              <th className="px-4 py-3">Validation Status</th>
              <th className="px-4 py-3">Invoice ID</th>
              <th className="px-4 py-3">Flag Reason</th>
              <th className="px-5 py-3">Severity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {records.map((rec) => (
              <tr
                key={rec.id}
                className="transition-colors hover:bg-slate-50/80"
              >
                <td className="px-5 py-3.5 font-medium text-slate-900">
                  {rec.vendorName}
                </td>
                <td className="px-4 py-3.5 font-mono whitespace-nowrap text-slate-800">
                  <div>{rec.gstin}</div>
                  {rec.expectedGstin && rec.expectedGstin !== rec.gstin ? (
                    <div className="text-[10px] text-slate-400">
                      Master: {rec.expectedGstin}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <Badge variant={STATUS_BADGE_MAP[rec.validationStatus]} dot>
                    {rec.validationStatus}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 font-mono font-medium whitespace-nowrap text-blue-600">
                  {rec.associatedInvoiceId}
                </td>
                <td className="px-4 py-3.5">
                  <p className="max-w-md leading-relaxed text-slate-600">
                    {rec.reason}
                  </p>
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <Badge variant={TIER_BADGE_MAP[rec.severity]}>
                    {rec.severity}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
