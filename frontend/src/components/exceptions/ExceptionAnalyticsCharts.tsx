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
import { EXCEPTION_CATEGORIES } from '../../data/mockExceptionsData';
import { formatINR } from '../../services/formatters';
import type {
  ExceptionRecord,
  ExceptionSeverity,
  MonthlyExceptionTrendPoint,
} from '../../types/finance';
import { Card, CardHeader } from '../ui/Card';

interface ExceptionAnalyticsChartsProps {
  exceptions: ExceptionRecord[];
  trends: MonthlyExceptionTrendPoint[];
}

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  'PO Amount Mismatch': 'PO Mismatch',
  'GRN Quantity Mismatch': 'GRN Mismatch',
  'GST / Tax Discrepancy': 'GST / Tax',
  'Duplicate Invoice': 'Duplicate',
  'Missing Purchase Order': 'Missing PO',
  'Missing Goods Receipt Note': 'Missing GRN',
  'Expense Policy Violation': 'Policy Rule',
  'Vendor Information Mismatch': 'Vendor Info',
};

const SEVERITY_META: {
  severity: ExceptionSeverity;
  color: string;
}[] = [
  { severity: 'Critical', color: '#E11D48' },
  { severity: 'High', color: '#EA580C' },
  { severity: 'Medium', color: '#F59E0B' },
  { severity: 'Low', color: '#2563EB' },
];

interface SimpleTooltipPayload {
  name?: string;
  value?: number;
  color?: string;
  payload?: {
    fullCategory?: string;
    impact?: number;
    severity?: string;
  };
}

function CategoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: SimpleTooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-slate-900">
        {item.payload?.fullCategory}
      </p>
      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
        {item.value} {item.value === 1 ? 'case' : 'cases'} ·{' '}
        {formatINR(item.payload?.impact ?? 0)} impact
      </p>
    </div>
  );
}

function SeverityTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: SimpleTooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-slate-900">
        {item.payload?.severity} Severity
      </p>
      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
        {item.value} {item.value === 1 ? 'exception' : 'exceptions'}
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
  payload?: SimpleTooltipPayload[];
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

export function ExceptionAnalyticsCharts({
  exceptions,
  trends,
}: ExceptionAnalyticsChartsProps) {
  const categoryData = useMemo(() => {
    return EXCEPTION_CATEGORIES.map((category) => {
      const matches = exceptions.filter((item) => item.category === category);
      const impact = matches.reduce(
        (sum, item) => sum + item.financialImpact,
        0,
      );
      return {
        shortLabel: SHORT_CATEGORY_LABELS[category] ?? category,
        fullCategory: category,
        count: matches.length,
        impact,
      };
    });
  }, [exceptions]);

  const severityData = useMemo(() => {
    return SEVERITY_META.map((meta) => ({
      severity: meta.severity,
      color: meta.color,
      count: exceptions.filter((item) => item.severity === meta.severity).length,
    }));
  }, [exceptions]);

  return (
    <section
      aria-label="Exception Analytics"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-12"
    >
      {/* 1. Exception Distribution by Category */}
      <Card className="flex flex-col xl:col-span-5">
        <CardHeader
          title="Exceptions by Category"
          subtitle="Live distribution across all 8 compliance & matching rules"
        />
        <div className="h-[270px] w-full px-3 pt-4 pb-3 sm:px-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryData}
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
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={94}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#334155', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                content={<CategoryTooltip />}
              />
              <Bar
                dataKey="count"
                fill="#2563EB"
                radius={[0, 4, 4, 0]}
                barSize={16}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 2. Severity Distribution */}
      <Card className="flex flex-col xl:col-span-3">
        <CardHeader
          title="Severity Split"
          subtitle="Priority breakdown of active cases"
        />
        <div className="flex flex-1 flex-col justify-between p-4">
          <div className="relative h-[165px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityData}
                  dataKey="count"
                  nameKey="severity"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={70}
                  paddingAngle={3}
                  stroke="none"
                >
                  {severityData.map((entry) => (
                    <Cell key={entry.severity} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<SeverityTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold text-slate-900 tabular-nums">
                {exceptions.length}
              </span>
              <span className="text-[10px] font-medium text-slate-500">
                Cases
              </span>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            {severityData.map((item) => (
              <div
                key={item.severity}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-xs"
              >
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.severity}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 3. Monthly Exception Trends */}
      <Card className="flex flex-col lg:col-span-2 xl:col-span-4">
        <CardHeader
          title="Monthly Exception Trends"
          subtitle="Sample detected vs. resolved volume (Jun–Nov 2026)"
          action={
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-indigo-600" />
                Detected
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Resolved
              </span>
            </div>
          }
        />
        <div className="h-[250px] w-full px-3 pt-4 pb-3 sm:px-4">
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
                dataKey="detected"
                name="Detected"
                stroke="#4F46E5"
                strokeWidth={2}
                fill="#4F46E5"
                fillOpacity={0.1}
              />
              <Area
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="#10B981"
                strokeWidth={2}
                fill="#10B981"
                fillOpacity={0.08}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </section>
  );
}
