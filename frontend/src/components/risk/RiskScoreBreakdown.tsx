import { Calculator, Info } from 'lucide-react';
import { useState } from 'react';
import { formatINR, formatShortDate } from '../../services/formatters';
import type { FraudRiskTier, InvoiceRiskAssessment } from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

const TIER_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

interface RiskScoreBreakdownProps {
  assessments: InvoiceRiskAssessment[];
}

export function RiskScoreBreakdown({ assessments }: RiskScoreBreakdownProps) {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    assessments[0]?.invoiceId ?? '',
  );

  const activeAssessment =
    assessments.find((item) => item.invoiceId === selectedInvoiceId) ??
    assessments[0];

  if (!activeAssessment) {
    return null;
  }

  return (
    <Card>
      <CardHeader
        title="Invoice Risk Scoring Engine (Simulated Rule-Based)"
        subtitle="Transparent 0–100 weighted heuristic model across 6 deterministic factors (not a trained ML model)"
        action={
          <Badge variant="info">
            <Calculator className="h-3 w-3" />
            Rule-Based Simulation
          </Badge>
        }
      />

      <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Screened Invoices List */}
        <div className="max-h-[420px] overflow-y-auto lg:col-span-5">
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Select Screened Invoice ({assessments.length})
          </div>
          <div className="divide-y divide-slate-100">
            {assessments.map((item) => {
              const isSelected = item.invoiceId === activeAssessment.invoiceId;
              return (
                <button
                  key={item.invoiceId}
                  type="button"
                  onClick={() => setSelectedInvoiceId(item.invoiceId)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {item.invoiceId}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatShortDate(item.invoiceDate)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {item.vendorName}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800 tabular-nums">
                      {item.score}/100
                    </span>
                    <Badge variant={TIER_BADGE_MAP[item.tier]}>{item.tier}</Badge>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Factor-by-Factor Breakdown */}
        <div className="space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-slate-900">
                  {activeAssessment.invoiceId}
                </span>
                <Badge variant={TIER_BADGE_MAP[activeAssessment.tier]}>
                  {activeAssessment.tier} Risk
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {activeAssessment.vendorName} ·{' '}
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatINR(activeAssessment.amount)}
                </span>
              </p>
            </div>

            <div className="text-right">
              <span className="text-[11px] font-medium text-slate-500">
                Composite Score
              </span>
              <p className="text-2xl font-semibold text-slate-900 tabular-nums">
                {activeAssessment.score}
                <span className="text-sm font-normal text-slate-400">/100</span>
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {activeAssessment.factors.map((factor) => {
              const pct = Math.round((factor.points / factor.maxWeight) * 100);
              return (
                <div
                  key={factor.id}
                  className="rounded-lg border border-slate-200/80 bg-white p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800">
                      {factor.label}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      +{factor.points} / {factor.maxWeight} pts
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        factor.points === 0
                          ? 'bg-emerald-400'
                          : pct >= 75
                            ? 'bg-rose-500'
                            : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {factor.explanation}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Thresholds: Low (0–24), Medium (25–49), High (50–74), Critical
              (75–100). Weights are summed and capped at 100 using deterministic
              frontend rules; no ML model is connected.
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
