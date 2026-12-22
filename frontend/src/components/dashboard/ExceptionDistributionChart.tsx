import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { ExceptionCategoryItem } from '../../types/finance';
import { Card, CardHeader } from '../ui/Card';

interface ExceptionDistributionChartProps {
  data: ExceptionCategoryItem[];
}

interface DonutTooltipPayloadItem {
  name?: string;
  value?: number;
  payload?: ExceptionCategoryItem;
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: DonutTooltipPayloadItem[];
}

function ExceptionTooltip({ active, payload }: DonutTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0]?.payload;
  if (!item) {
    return null;
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span className="text-xs font-semibold text-slate-900">
          {item.name}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-600 tabular-nums">
        {item.count} invoices ({item.percentage}%)
      </p>
    </div>
  );
}

export function ExceptionDistributionChart({
  data,
}: ExceptionDistributionChartProps) {
  const totalExceptions = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Exception Distribution"
        subtitle="Breakdown of 89 active invoice exceptions by category"
      />

      <div className="grid flex-1 grid-cols-1 items-center gap-4 p-5 sm:grid-cols-12">
        <div className="relative h-[220px] sm:col-span-6">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={62}
                outerRadius={88}
                paddingAngle={3}
                stroke="none"
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<ExceptionTooltip />} />
            </PieChart>
          </ResponsiveContainer>

          {/* Center Donut Summary */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {totalExceptions}
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              Total Flags
            </span>
          </div>
        </div>

        {/* Category Breakdown Legend */}
        <div className="space-y-2.5 sm:col-span-6">
          {data.map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-xs font-medium text-slate-700">
                  {item.name}
                </span>
              </div>
              <div className="ml-3 flex shrink-0 items-center gap-2 tabular-nums">
                <span className="text-xs font-semibold text-slate-900">
                  {item.count}
                </span>
                <span className="text-[11px] text-slate-400">
                  ({item.percentage}%)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
