import { Timer } from 'lucide-react';
import { useMemo } from 'react';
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
import { formatINR } from '../../services/formatters';
import type {
  ApprovalRecord,
  ApprovalStatus,
  MonthlyApprovalTrendPoint,
} from '../../types/finance';
import { Badge } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

interface ApprovalAnalyticsProps {
  approvals: ApprovalRecord[];
  trends: MonthlyApprovalTrendPoint[];
}

const STATUS_META: { status: ApprovalStatus; color: string }[] = [
  { status: 'Pending', color: '#2563EB' },
  { status: 'Approved', color: '#10B981' },
  { status: 'Escalated', color: '#F59E0B' },
  { status: 'Changes Requested', color: '#6366F1' },
  { status: 'Rejected', color: '#E11D48' },
];

interface ChartTooltipItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: {
    status?: string;
    department?: string;
    amount?: number;
  };
}

function StatusTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ChartTooltipItem[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-slate-900">
        {item.payload?.status}
      </p>
      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
        {item.value} {item.value === 1 ? 'record' : 'records'}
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
  payload?: ChartTooltipItem[];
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

function DepartmentTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ChartTooltipItem[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-semibold text-slate-900">
        {item.payload?.department}
      </p>
      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
        {formatINR(item.payload?.amount ?? 0)}
      </p>
    </div>
  );
}

export function ApprovalAnalytics({
  approvals,
  trends,
}: ApprovalAnalyticsProps) {
  const statusData = useMemo(() => {
    return STATUS_META.map((meta) => ({
      status: meta.status,
      color: meta.color,
      count: approvals.filter((item) => item.status === meta.status).length,
    }));
  }, [approvals]);

  const departmentData = useMemo(() => {
    const map = new Map<string, number>();
    approvals.forEach((record) => {
      map.set(
        record.department,
        (map.get(record.department) ?? 0) + record.invoiceAmount,
      );
    });
    return Array.from(map.entries())
      .map(([department, amount]) => ({
        shortName:
          department.length > 16 ? `${department.slice(0, 15)}…` : department,
        department,
        amount,
        amountLakhs: Number((amount / 100000).toFixed(1)),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [approvals]);

  const turnaroundMetrics = useMemo(() => {
    const completed = approvals.filter(
      (item) =>
        item.status === 'Approved' && typeof item.turnaroundHours === 'number',
    );
    const hoursList = completed.map((item) => item.turnaroundHours ?? 0);
    const avgHours =
      hoursList.length > 0
        ? (
            hoursList.reduce((sum, val) => sum + val, 0) / hoursList.length
          ).toFixed(1)
        : '0.0';
    const fastest = hoursList.length > 0 ? Math.min(...hoursList) : 0;
    const slowest = hoursList.length > 0 ? Math.max(...hoursList) : 0;

    return {
      completedCount: completed.length,
      avgHours,
      fastest,
      slowest,
    };
  }, [approvals]);

  const activeWorkflowsCount = useMemo(
    () =>
      approvals.filter(
        (item) => item.status !== 'Approved' && item.status !== 'Rejected',
      ).length,
    [approvals],
  );

  return (
    <section
      aria-label="Approval Analytics"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* 1. Approval Status Distribution */}
      <Card className="flex flex-col">
        <CardHeader
          title="Approval Status Distribution"
          subtitle={`By individual status (${activeWorkflowsCount} active non-finalized = Pending + Escalated + Changes Requested)`}
        />
        <div className="grid flex-1 grid-cols-1 items-center gap-4 p-5 sm:grid-cols-12">
          <div className="relative h-[200px] sm:col-span-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={3}
                  stroke="none"
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<StatusTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                {approvals.length}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Workflows
              </span>
            </div>
          </div>

          <div className="space-y-2 sm:col-span-6">
            {statusData.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.status}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 2. Monthly Approval Trends */}
      <Card className="flex flex-col">
        <CardHeader
          title="Monthly Approval Trends"
          subtitle="Simulated monthly approval outcomes (Jun–Nov 2026)"
          action={
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Approved
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                Pending
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Rejected
              </span>
            </div>
          }
        />
        <div className="h-[240px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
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
              <Line
                type="monotone"
                dataKey="approved"
                name="Approved"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="pending"
                name="Pending"
                stroke="#2563EB"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="rejected"
                name="Rejected"
                stroke="#F43F5E"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 3. Approval Amount by Department */}
      <Card className="flex flex-col">
        <CardHeader
          title="Approval Amount by Department"
          subtitle="Total invoice value (₹ Lakhs) routed per cost center group"
        />
        <div className="h-[240px] w-full px-3 pt-4 pb-3 sm:px-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={departmentData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="#E2E8F0"
              />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
                unit="L"
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={120}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#334155', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                content={<DepartmentTooltip />}
              />
              <Bar
                dataKey="amountLakhs"
                fill="#4F46E5"
                radius={[0, 4, 4, 0]}
                barSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 4. Average Approval Turnaround Time */}
      <Card className="flex flex-col">
        <CardHeader
          title="Average Approval Turnaround Time"
          subtitle="Derived from completed approvals in local dataset (Simulated SLA)"
          action={
            <Badge variant="info">
              <Timer className="h-3 w-3" />
              {turnaroundMetrics.completedCount} Completed
            </Badge>
          }
        />
        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Overall Mean Turnaround
              </p>
              <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {turnaroundMetrics.avgHours}{' '}
                <span className="text-sm font-normal text-slate-500">hrs</span>
              </p>
            </div>
            <div className="flex gap-4 text-xs tabular-nums">
              <div>
                <span className="text-slate-400">Fastest</span>
                <p className="font-semibold text-emerald-700">
                  {turnaroundMetrics.fastest} hrs
                </p>
              </div>
              <div>
                <span className="text-slate-400">Slowest</span>
                <p className="font-semibold text-slate-800">
                  {turnaroundMetrics.slowest} hrs
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              {
                stage: 'Level 1 · Department Manager',
                avg: '4.2 hrs avg',
                pct: 28,
                color: 'bg-blue-600',
              },
              {
                stage: 'Level 2 · Finance Controller',
                avg: '7.6 hrs avg',
                pct: 52,
                color: 'bg-indigo-600',
              },
              {
                stage: 'Level 3 · CFO / Senior Approver',
                avg: '7.5 hrs avg',
                pct: 50,
                color: 'bg-emerald-600',
              },
            ].map((row) => (
              <div key={row.stage} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">
                    {row.stage}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {row.avg}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${row.color}`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </section>
  );
}
