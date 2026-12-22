import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FRAUD_ALERT_CATEGORIES } from '../../data/mockRiskData';
import type {
  FraudAlertRecord,
  FraudRiskTier,
  InvoiceRiskAssessment,
  MonthlyRiskTrendPoint,
  VendorRiskProfile,
} from '../../types/finance';
import { Card, CardHeader } from '../ui/Card';

interface RiskAnalyticsChartsProps {
  assessments: InvoiceRiskAssessment[];
  alerts: FraudAlertRecord[];
  trends: MonthlyRiskTrendPoint[];
  vendors: VendorRiskProfile[];
}

const TIER_COLORS: Record<FraudRiskTier, string> = {
  Low: '#10B981',
  Medium: '#F59E0B',
  High: '#EA580C',
  Critical: '#E11D48',
};

const SHORT_ALERT_LABELS: Record<string, string> = {
  'Duplicate Submission': 'Duplicate',
  'GSTIN Irregularity': 'GSTIN',
  'Amount Anomaly': 'Amount',
  'Vendor Master Mismatch': 'Vendor Info',
  'Control Bypass (PO/GRN)': 'PO / GRN',
  'Exception Escalation': 'Exceptions',
};

interface GenericTooltipPayload {
  name?: string;
  value?: number;
  color?: string;
  payload?: {
    tier?: string;
    fullName?: string;
    vendorName?: string;
    tierLabel?: string;
  };
}

function SimpleCountTooltip({
  active,
  payload,
  unit,
}: {
  active?: boolean;
  payload?: GenericTooltipPayload[];
  unit: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const entry = payload[0];
  const label =
    entry.payload?.fullName ??
    entry.payload?.tier ??
    entry.payload?.vendorName ??
    entry.name;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-slate-900">{label}</p>
      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
        {entry.value} {unit}
      </p>
    </div>
  );
}

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: GenericTooltipPayload[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="mb-1 text-xs font-semibold text-slate-900">{label} 2026</p>
      {payload.map((entry) => (
        <div
          key={entry.name}
          className="flex items-center justify-between gap-4 text-xs"
        >
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function RiskAnalyticsCharts({
  assessments,
  alerts,
  trends,
  vendors,
}: RiskAnalyticsChartsProps) {
  const tierDistribution = useMemo(() => {
    const tiers: FraudRiskTier[] = ['Low', 'Medium', 'High', 'Critical'];
    return tiers.map((tier) => ({
      tier,
      count: assessments.filter((item) => item.tier === tier).length,
      color: TIER_COLORS[tier],
    }));
  }, [assessments]);

  const alertCategoryData = useMemo(() => {
    return FRAUD_ALERT_CATEGORIES.map((category) => ({
      shortName: SHORT_ALERT_LABELS[category] ?? category,
      fullName: category,
      count: alerts.filter((alert) => alert.category === category).length,
    }));
  }, [alerts]);

  const topVendorsData = useMemo(() => {
    return [...vendors]
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 6)
      .map((vendor) => ({
        shortVendor:
          vendor.vendorName.length > 18
            ? `${vendor.vendorName.slice(0, 17)}…`
            : vendor.vendorName,
        vendorName: vendor.vendorName,
        riskScore: vendor.riskScore,
        color: TIER_COLORS[vendor.riskTier],
      }));
  }, [vendors]);

  return (
    <section
      aria-label="Fraud and Risk Analytics"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* 1. Invoice Risk Distribution */}
      <Card className="flex flex-col">
        <CardHeader
          title="Invoice Risk Distribution"
          subtitle="Screened invoices segmented by deterministic risk score band"
        />
        <div className="grid flex-1 grid-cols-1 items-center gap-4 p-5 sm:grid-cols-12">
          <div className="relative h-[200px] sm:col-span-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={tierDistribution}
                  dataKey="count"
                  nameKey="tier"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={3}
                  stroke="none"
                >
                  {tierDistribution.map((entry) => (
                    <Cell key={entry.tier} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<SimpleCountTooltip unit="invoices" />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                {assessments.length}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Screened
              </span>
            </div>
          </div>

          <div className="space-y-2 sm:col-span-6">
            {tierDistribution.map((item) => (
              <div
                key={item.tier}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.tier}
                  <span className="text-[11px] text-slate-400">
                    {item.tier === 'Low' && '(0–24)'}
                    {item.tier === 'Medium' && '(25–49)'}
                    {item.tier === 'High' && '(50–74)'}
                    {item.tier === 'Critical' && '(75–100)'}
                  </span>
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 2. Fraud Alert Categories */}
      <Card className="flex flex-col">
        <CardHeader
          title="Fraud Alert Categories"
          subtitle="Active and resolved alerts grouped by rule trigger category"
        />
        <div className="h-[245px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={alertCategoryData}
              margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="shortName"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                content={<SimpleCountTooltip unit="alerts" />}
              />
              <Bar
                dataKey="count"
                fill="#4F46E5"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 3. Monthly Risk Trends */}
      <Card className="flex flex-col">
        <CardHeader
          title="Monthly Risk Trends"
          subtitle="Sample fraud alerts detected vs. resolved (Jun–Nov 2026)"
          action={
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Alerts
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                Resolved
              </span>
            </div>
          }
        />
        <div className="h-[245px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={trends}
              margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <Tooltip content={<TrendTooltip />} />
              <Area
                type="monotone"
                dataKey="alerts"
                name="Alerts"
                stroke="#F43F5E"
                strokeWidth={2}
                fill="#F43F5E"
                fillOpacity={0.1}
              />
              <Area
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="#2563EB"
                strokeWidth={2}
                fill="#2563EB"
                fillOpacity={0.08}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 4. Vendor Risk Comparison */}
      <Card className="flex flex-col">
        <CardHeader
          title="Vendor Risk Comparison"
          subtitle="Highest-risk sample vendors ranked by composite score (0–100)"
        />
        <div className="h-[245px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topVendorsData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="#E2E8F0"
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="shortVendor"
                width={120}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#334155', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                content={<SimpleCountTooltip unit="/ 100 risk score" />}
              />
              <Bar dataKey="riskScore" radius={[0, 4, 4, 0]} barSize={16}>
                {topVendorsData.map((entry) => (
                  <Cell key={entry.vendorName} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </section>
  );
}
