import { CopyCheck, Info, ShieldAlert } from 'lucide-react';
import { formatINR } from '../../services/formatters';
import type {
  DuplicateDetectionRecord,
  FraudRiskTier,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

const TIER_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

interface DuplicateDetectionTableProps {
  duplicates: DuplicateDetectionRecord[];
  onInvestigateAlert: (alertId: string) => void;
}

export function DuplicateDetectionTable({
  duplicates,
  onInvestigateAlert,
}: DuplicateDetectionTableProps) {
  return (
    <Card>
      <CardHeader
        title="Duplicate Invoice Detection"
        subtitle="Cross-invoice matching across invoice numbers, vendor pairs, amounts, and submission cadence"
        action={
          <Badge variant="indigo">
            <CopyCheck className="h-3 w-3" />
            {duplicates.length} Flagged Pairs
          </Badge>
        }
      />

      <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-blue-600" />
          Similar amounts from the same vendor (such as recurring monthly
          retainers) are surfaced for verification only and are not treated as
          proof of fraud on their own.
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3">Original Invoice</th>
              <th className="px-4 py-3">Potential Duplicate</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Match Pattern</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3">Detection Reason</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {duplicates.map((item) => (
              <tr
                key={item.id}
                className="transition-colors hover:bg-slate-50/80"
              >
                <td className="px-5 py-3.5 font-mono font-medium whitespace-nowrap text-slate-700">
                  {item.originalInvoiceId}
                </td>
                <td className="px-4 py-3.5 font-mono font-semibold whitespace-nowrap text-blue-600">
                  {item.duplicateInvoiceId}
                </td>
                <td className="px-4 py-3.5 font-medium text-slate-900">
                  {item.vendorName}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {item.matchType}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                  {formatINR(item.amount)}
                </td>
                <td className="px-4 py-3.5">
                  <p className="max-w-xs leading-relaxed text-slate-600">
                    {item.detectionReason}
                  </p>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <Badge variant={TIER_BADGE_MAP[item.severity]}>
                    {item.severity}
                  </Badge>
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onInvestigateAlert(item.linkedAlertId)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-blue-600" />
                    Investigate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
