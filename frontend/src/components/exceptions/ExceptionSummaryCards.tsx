import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Flame,
  ShieldAlert,
} from 'lucide-react';
import { useMemo } from 'react';
import type { ExceptionRecord } from '../../types/finance';
import { Card } from '../ui/Card';

interface ExceptionSummaryCardsProps {
  exceptions: ExceptionRecord[];
}

export function ExceptionSummaryCards({
  exceptions,
}: ExceptionSummaryCardsProps) {
  const stats = useMemo(() => {
    let critical = 0;
    let high = 0;
    let medium = 0;
    let resolved = 0;

    exceptions.forEach((exc) => {
      if (exc.severity === 'Critical') {
        critical += 1;
      } else if (exc.severity === 'High') {
        high += 1;
      } else if (exc.severity === 'Medium') {
        medium += 1;
      }
      if (exc.resolutionStatus === 'Resolved') {
        resolved += 1;
      }
    });

    return {
      total: exceptions.length,
      critical,
      high,
      medium,
      resolved,
    };
  }, [exceptions]);

  const cards = [
    {
      label: 'Total Exceptions',
      value: stats.total,
      caption: 'All flagged sample cases',
      icon: AlertTriangle,
      tone: 'bg-blue-50 text-blue-600 ring-blue-600/10',
    },
    {
      label: 'Critical Exceptions',
      value: stats.critical,
      caption: 'Immediate hold recommended',
      icon: AlertOctagon,
      tone: 'bg-rose-50 text-rose-600 ring-rose-600/15',
    },
    {
      label: 'High Priority Exceptions',
      value: stats.high,
      caption: 'Controller escalation needed',
      icon: Flame,
      tone: 'bg-orange-50 text-orange-600 ring-orange-600/15',
    },
    {
      label: 'Medium Priority Exceptions',
      value: stats.medium,
      caption: 'Variance & GRN follow-ups',
      icon: ShieldAlert,
      tone: 'bg-amber-50 text-amber-600 ring-amber-600/15',
    },
    {
      label: 'Resolved Exceptions',
      value: stats.resolved,
      caption: 'Cleared via human review',
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
    },
  ];

  return (
    <section aria-label="Exception Summary Metrics">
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
