import {
  Activity,
  AlertOctagon,
  CalendarClock,
  Cpu,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useMemo } from 'react';
import { auditService } from '../../services/auditService';
import type { AuditEvent } from '../../types/finance';
import { Card } from '../ui/Card';

interface AuditDashboardProps {
  events: AuditEvent[];
}

export function AuditDashboard({ events }: AuditDashboardProps) {
  const summary = useMemo(
    () => auditService.getAuditSummary(events),
    [events],
  );

  const cards = [
    {
      label: 'Total Audit Events',
      value: summary.totalEvents,
      caption: 'All visible simulated events',
      icon: Activity,
      tone: 'bg-blue-50 text-blue-600 ring-blue-600/10',
    },
    {
      label: 'User Actions',
      value: summary.userActions,
      caption: 'Human-initiated operations',
      icon: UserCheck,
      tone: 'bg-indigo-50 text-indigo-600 ring-indigo-600/10',
    },
    {
      label: 'System Events',
      value: summary.systemEvents,
      caption: `${summary.systemEvents - summary.aiAgentEvents} System · ${summary.aiAgentEvents} AI Agent`,
      icon: Cpu,
      tone: 'bg-slate-100 text-slate-700 ring-slate-500/15',
    },
    {
      label: 'Critical Events',
      value: summary.criticalEvents,
      caption: 'Highest compliance priority',
      icon: AlertOctagon,
      tone: 'bg-rose-50 text-rose-600 ring-rose-600/15',
    },
    {
      label: 'Failed Actions',
      value: summary.failedActions,
      caption: 'Blocked or failed validations',
      icon: XCircle,
      tone: 'bg-amber-50 text-amber-600 ring-amber-600/15',
    },
    {
      label: "Today's Activities",
      value: summary.todayActivities,
      caption: 'Current day & live session',
      icon: CalendarClock,
      tone: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
    },
  ];

  return (
    <section aria-label="Audit Trail KPI Summary">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-4">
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
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {card.caption}
              </p>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
