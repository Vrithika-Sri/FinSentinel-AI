import { Activity } from 'lucide-react';
import { formatINR, formatShortDate } from '../../services/formatters';
import type {
  FraudRiskTier,
  TransactionAnomalyRecord,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

const TIER_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

interface TransactionAnomalyTableProps {
  anomalies: TransactionAnomalyRecord[];
}

export function TransactionAnomalyTable({
  anomalies,
}: TransactionAnomalyTableProps) {
  return (
    <Card>
      <CardHeader
        title="Transaction Anomaly Monitoring"
        subtitle="Deterministic rule monitoring for amount spikes, rapid submissions, and billing shifts"
        action={
          <Badge variant="warning">
            <Activity className="h-3 w-3" />
            {anomalies.length} Anomalies
          </Badge>
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3">Detected Anomaly</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Invoice ID</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3">Baseline</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Detected</th>
              <th className="px-5 py-3">Severity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {anomalies.map((item) => (
              <tr
                key={item.id}
                className="transition-colors hover:bg-slate-50/80"
              >
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {item.anomalyType}
                  </span>
                </td>
                <td className="px-4 py-3.5 font-medium text-slate-900">
                  {item.vendorName}
                </td>
                <td className="px-4 py-3.5 font-mono font-semibold whitespace-nowrap text-blue-600">
                  {item.invoiceId}
                </td>
                <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                  {formatINR(item.amount)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                  {item.historicalBaseline}
                </td>
                <td className="px-4 py-3.5">
                  <p className="max-w-xs leading-relaxed text-slate-600">
                    {item.reason}
                  </p>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 tabular-nums">
                  {formatShortDate(item.detectedAt)}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <Badge variant={TIER_BADGE_MAP[item.severity]}>
                    {item.severity}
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
