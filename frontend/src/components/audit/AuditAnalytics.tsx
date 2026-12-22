import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { auditService } from '../../services/auditService';
import type {
  AuditActionType,
  AuditEvent,
  AuditSeverity,
} from '../../types/finance';
import { Card, CardHeader } from '../ui/Card';

interface AuditAnalyticsProps {
  events: AuditEvent[];
}

const ACTION_COLORS: Record<AuditActionType, string> = {
  Created: '#2563EB',
  Updated: '#4F46E5',
  Approved: '#10B981',
  Rejected: '#E11D48',
  Escalated: '#F59E0B',
  Resolved: '#059669',
  Deleted: '#64748B',
  Exported: '#0EA5E9',
  'Login / Access': '#8B5CF6',
  'System Generated': '#334155',
};

const SEVERITY_COLORS: Record<AuditSeverity, string> = {
  Critical: '#E11D48',
  High: '#EA580C',
  Medium: '#F59E0B',
  Low: '#2563EB',
  Informational: '#64748B',
};

const SHORT_MODULE_LABELS: Record<string, string> = {
  'Invoice Management': 'Invoices',
  'Exception Management': 'Exceptions',
  'Fraud & Risk Detection': 'Fraud & Risk',
  'Approval Workflow': 'Approvals',
  'System Operations': 'System Ops',
};

interface GenericTooltipPayload {
  name?: string;
  value?: number;
  color?: string;
  payload?: {
    module?: string;
    action?: string;
    severity?: string;
  };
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
      <p className="mb-1 text-xs font-semibold text-slate-900">{label}</p>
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

function CountTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: GenericTooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const entry = payload[0];
  const label =
    entry.payload?.module ??
    entry.payload?.action ??
    entry.payload?.severity ??
    entry.name;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-slate-900">{label}</p>
      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
        {entry.value} {entry.value === 1 ? 'event' : 'events'}
      </p>
    </div>
  );
}

export function AuditAnalytics({ events }: AuditAnalyticsProps) {
  const [granularity, setGranularity] = useState<'daily' | 'weekly'>('daily');

  const trendData = useMemo(
    () => auditService.getAuditTrends(events, granularity),
    [events, granularity],
  );

  const moduleData = useMemo(
    () =>
      auditService.getModuleDistribution(events).map((item) => ({
        ...item,
        shortModule: SHORT_MODULE_LABELS[item.module] ?? item.module,
      })),
    [events],
  );

  const actionData = useMemo(
    () =>
      auditService
        .getActionDistribution(events)
        .filter((item) => item.count > 0)
        .map((item) => ({
          ...item,
          color: ACTION_COLORS[item.action],
        })),
    [events],
  );

  const severityData = useMemo(
    () =>
      auditService.getSeverityDistribution(events).map((item) => ({
        ...item,
        color: SEVERITY_COLORS[item.severity],
      })),
    [events],
  );

  return (
    <section
      aria-label="Audit Activity Analytics"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* A. Activity Trend */}
      <Card className="flex flex-col">
        <CardHeader
          title="Activity Trend"
          subtitle="Audit event volume derived from the active ledger"
          action={
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGranularity('daily')}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                  granularity === 'daily'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setGranularity('weekly')}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                  granularity === 'weekly'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Weekly
              </button>
            </div>
          }
        />
        <div className="h-[245px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={trendData}
              margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="label"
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
              <Tooltip content={<TrendTooltip />} />
              <Line
                type="monotone"
                dataKey="total"
                name="Total"
                stroke="#2563EB"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="userActions"
                name="User Actions"
                stroke="#4F46E5"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="systemEvents"
                name="System / AI"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* B. Activity by Module */}
      <Card className="flex flex-col">
        <CardHeader
          title="Activity by Module"
          subtitle="Events recorded across FinSentinel AI modules"
        />
        <div className="h-[245px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={moduleData}
              margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="shortModule"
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
                content={<CountTooltip />}
              />
              <Bar
                dataKey="count"
                fill="#2563EB"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* C. Action Distribution */}
      <Card className="flex flex-col">
        <CardHeader
          title="Action Distribution"
          subtitle="Operations recorded across visible audit events"
        />
        <div className="grid flex-1 grid-cols-1 items-center gap-4 p-5 sm:grid-cols-12">
          <div className="relative h-[200px] sm:col-span-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={actionData}
                  dataKey="count"
                  nameKey="action"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                  stroke="none"
                >
                  {actionData.map((entry) => (
                    <Cell key={entry.action} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CountTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                {events.length}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Events
              </span>
            </div>
          </div>

          <div className="grid max-h-[210px] grid-cols-1 gap-1.5 overflow-y-auto sm:col-span-6">
            {actionData.map((item) => (
              <div
                key={item.action}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.action}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* D. Severity Distribution */}
      <Card className="flex flex-col">
        <CardHeader
          title="Severity Distribution"
          subtitle="Events grouped by compliance severity classification"
        />
        <div className="h-[245px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={severityData}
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
                dataKey="severity"
                width={96}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#334155', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                content={<CountTooltip />}
              />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                {severityData.map((entry) => (
                  <Cell key={entry.severity} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </section>
  );
}
