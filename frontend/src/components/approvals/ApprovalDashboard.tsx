import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useMemo } from 'react';
import { isApprovalOverdue } from '../../services/financeService';
import type {
  ApprovalRecord,
  ApproverRole,
  InvoiceRiskAssessment,
} from '../../types/finance';
import { Card } from '../ui/Card';

interface ApprovalDashboardProps {
  approvals: ApprovalRecord[];
  activeRole: ApproverRole;
  riskByInvoiceId: Map<string, InvoiceRiskAssessment>;
}

export function ApprovalDashboard({
  approvals,
  activeRole,
  riskByInvoiceId,
}: ApprovalDashboardProps) {
  const stats = useMemo(() => {
    let totalPending = 0;
    let pendingOnly = 0;
    let escalatedOnly = 0;
    let changesRequestedOnly = 0;
    let awaitingMine = 0;
    let approved = 0;
    let rejected = 0;
    let overdue = 0;
    let highRisk = 0;

    approvals.forEach((record) => {
      const isTerminal =
        record.status === 'Approved' || record.status === 'Rejected';
      if (!isTerminal) {
        totalPending += 1;
        if (record.status === 'Pending') {
          pendingOnly += 1;
        } else if (record.status === 'Escalated') {
          escalatedOnly += 1;
        } else if (record.status === 'Changes Requested') {
          changesRequestedOnly += 1;
        }
        if (record.currentApproverRole === activeRole) {
          awaitingMine += 1;
        }
      }
      if (record.status === 'Approved') {
        approved += 1;
      } else if (record.status === 'Rejected') {
        rejected += 1;
      }
      if (isApprovalOverdue(record)) {
        overdue += 1;
      }

      const risk = riskByInvoiceId.get(record.invoiceId);
      if (risk && (risk.tier === 'High' || risk.tier === 'Critical')) {
        highRisk += 1;
      }
    });

    return {
      totalPending,
      pendingOnly,
      escalatedOnly,
      changesRequestedOnly,
      awaitingMine,
      approved,
      rejected,
      overdue,
      highRisk,
    };
  }, [approvals, activeRole, riskByInvoiceId]);

  const cards = [
    {
      label: 'Total Pending Approvals',
      value: stats.totalPending,
      caption: `${stats.pendingOnly} Pending · ${stats.escalatedOnly} Escalated · ${stats.changesRequestedOnly} Changes`,
      tooltip:
        'Includes all active non-finalized workflows: Pending + Escalated + Changes Requested.',
      icon: Clock,
      tone: 'bg-blue-50 text-blue-600 ring-blue-600/10',
    },
    {
      label: 'Awaiting My Approval',
      value: stats.awaitingMine,
      caption: `Role: ${activeRole}`,
      icon: UserCheck,
      tone: 'bg-indigo-50 text-indigo-600 ring-indigo-600/10',
    },
    {
      label: 'Approved This Month',
      value: stats.approved,
      caption: 'Finalized for settlement',
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
    },
    {
      label: 'Rejected Invoices',
      value: stats.rejected,
      caption: 'Halted at stage review',
      icon: XCircle,
      tone: 'bg-rose-50 text-rose-600 ring-rose-600/10',
    },
    {
      label: 'Overdue Approvals',
      value: stats.overdue,
      caption: 'Past SLA approval deadline',
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-600 ring-amber-600/15',
    },
    {
      label: 'High-Risk Approvals',
      value: stats.highRisk,
      caption: 'Phase 4 risk score ≥ 50',
      icon: ShieldAlert,
      tone: 'bg-orange-50 text-orange-600 ring-orange-600/15',
    },
  ];

  return (
    <section aria-label="Approval KPI Summary">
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
              <p
                className="mt-1 truncate text-[11px] text-slate-500"
                title={card.tooltip ?? card.caption}
              >
                {card.caption}
              </p>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
