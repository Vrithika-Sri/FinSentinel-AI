import {
  AlertOctagon,
  BellRing,
  Building2,
  Flame,
  ShieldCheck,
} from 'lucide-react';
import { useMemo } from 'react';
import type {
  FraudAlertRecord,
  InvoiceRiskAssessment,
  VendorRiskProfile,
} from '../../types/finance';
import { Card } from '../ui/Card';

interface RiskSummaryCardsProps {
  assessments: InvoiceRiskAssessment[];
  vendors: VendorRiskProfile[];
  alerts: FraudAlertRecord[];
}

export function RiskSummaryCards({
  assessments,
  vendors,
  alerts,
}: RiskSummaryCardsProps) {
  const stats = useMemo(() => {
    const highRiskInvoices = assessments.filter(
      (item) => item.tier === 'High',
    ).length;
    const criticalRiskInvoices = assessments.filter(
      (item) => item.tier === 'Critical',
    ).length;
    const suspiciousVendors = vendors.filter(
      (vendor) => vendor.riskScore >= 50,
    ).length;
    const activeFraudAlerts = alerts.filter(
      (alert) => alert.status !== 'Resolved',
    ).length;

    return {
      totalScreened: assessments.length,
      highRiskInvoices,
      criticalRiskInvoices,
      suspiciousVendors,
      activeFraudAlerts,
    };
  }, [assessments, vendors, alerts]);

  const cards = [
    {
      label: 'Total Invoices Screened',
      value: stats.totalScreened,
      caption: 'Deterministic rule-based scan',
      icon: ShieldCheck,
      tone: 'bg-blue-50 text-blue-600 ring-blue-600/10',
    },
    {
      label: 'High Risk Invoices',
      value: stats.highRiskInvoices,
      caption: 'Score 50–74 · Review required',
      icon: Flame,
      tone: 'bg-orange-50 text-orange-600 ring-orange-600/15',
    },
    {
      label: 'Critical Risk Invoices',
      value: stats.criticalRiskInvoices,
      caption: 'Score 75–100 · Payout hold',
      icon: AlertOctagon,
      tone: 'bg-rose-50 text-rose-600 ring-rose-600/15',
    },
    {
      label: 'Suspicious Vendors',
      value: stats.suspiciousVendors,
      caption: 'Vendors with risk score ≥ 50',
      icon: Building2,
      tone: 'bg-indigo-50 text-indigo-600 ring-indigo-600/10',
    },
    {
      label: 'Active Fraud Alerts',
      value: stats.activeFraudAlerts,
      caption: 'Open, investigating, or escalated',
      icon: BellRing,
      tone: 'bg-amber-50 text-amber-600 ring-amber-600/15',
    },
  ];

  return (
    <section aria-label="Risk Summary Metrics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {card.label}
                </span>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${card.tone}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.caption}</p>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
