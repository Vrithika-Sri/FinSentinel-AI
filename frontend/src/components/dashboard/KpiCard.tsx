import {
  AlertTriangle,
  Clock,
  FileCheck2,
  IndianRupee,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { KpiMetric, KpiTone } from '../../types/finance';
import { Card } from '../ui/Card';

const ICON_MAP = {
  'file-check': FileCheck2,
  'indian-rupee': IndianRupee,
  clock: Clock,
  'alert-triangle': AlertTriangle,
  'shield-alert': ShieldAlert,
} as const;

const TONE_STYLES: Record<KpiTone, string> = {
  blue: 'bg-blue-50 text-blue-600 ring-blue-600/10',
  indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-600/10',
  amber: 'bg-amber-50 text-amber-600 ring-amber-600/15',
  rose: 'bg-rose-50 text-rose-600 ring-rose-600/10',
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-600/10',
};

interface KpiCardProps {
  metric: KpiMetric;
}

export function KpiCard({ metric }: KpiCardProps) {
  const Icon = ICON_MAP[metric.icon];
  const isPositiveOutcome =
    (metric.trend === 'up' && metric.positiveIsGood) ||
    (metric.trend === 'down' && !metric.positiveIsGood);

  const TrendIcon = metric.trend === 'down' ? TrendingDown : TrendingUp;

  return (
    <Card className="p-4 transition-shadow hover:shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500">
          {metric.label}
        </span>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${TONE_STYLES[metric.tone]}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {metric.value}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
            isPositiveOutcome
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <TrendIcon className="h-3 w-3" aria-hidden="true" />
          {metric.delta}
        </span>
      </div>

      <p className="mt-2 text-xs text-slate-500">{metric.comparisonText}</p>
    </Card>
  );
}
