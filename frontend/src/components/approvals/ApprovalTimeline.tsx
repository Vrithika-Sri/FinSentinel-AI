import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { formatDateTime, formatShortDate } from '../../services/formatters';
import type {
  ApprovalRecord,
  ApprovalStageStatus,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';

const STAGE_BADGE_MAP: Record<ApprovalStageStatus, BadgeVariant> = {
  Completed: 'success',
  Pending: 'warning',
  Rejected: 'danger',
  Escalated: 'indigo',
  'Not Required': 'neutral',
};

function StageIcon({ status }: { status: ApprovalStageStatus }) {
  if (status === 'Completed') {
    return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  }
  if (status === 'Rejected') {
    return <XCircle className="h-4 w-4 text-rose-600" />;
  }
  if (status === 'Escalated') {
    return <AlertTriangle className="h-4 w-4 text-indigo-600" />;
  }
  if (status === 'Not Required') {
    return <MinusCircle className="h-4 w-4 text-slate-400" />;
  }
  return <Clock className="h-4 w-4 text-amber-600" />;
}

interface ApprovalTimelineProps {
  record: ApprovalRecord;
}

export function ApprovalTimeline({ record }: ApprovalTimelineProps) {
  const finalStatusBadge: BadgeVariant =
    record.status === 'Approved'
      ? 'success'
      : record.status === 'Rejected'
        ? 'danger'
        : 'neutral';

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      {/* 1. Invoice Submitted */}
      <div className="relative flex gap-3 border-l-2 border-emerald-200 pl-4 pb-2">
        <div className="mt-0.5 shrink-0">
          <FileCheck2 className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900">
              1. Invoice Submitted
            </p>
            <Badge variant="success">Completed</Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            System Routing · {formatShortDate(record.submittedDate)}
          </p>
          <p className="mt-1 text-xs text-slate-600">{record.routingReason}</p>
        </div>
      </div>

      {/* 2, 3, 4. Stage Reviews */}
      {record.stages.map((stage, idx) => {
        const borderColor =
          stage.status === 'Completed'
            ? 'border-emerald-200'
            : stage.status === 'Rejected'
              ? 'border-rose-200'
              : stage.status === 'Escalated'
                ? 'border-indigo-200'
                : 'border-slate-200';

        return (
          <div
            key={stage.levelNumber}
            className={`relative flex gap-3 border-l-2 ${borderColor} pl-4 pb-2`}
          >
            <div className="mt-0.5 shrink-0">
              <StageIcon status={stage.status} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-xs font-semibold ${
                    stage.status === 'Not Required'
                      ? 'text-slate-400'
                      : 'text-slate-900'
                  }`}
                >
                  {idx + 2}. {stage.role} Review
                </p>
                <Badge variant={STAGE_BADGE_MAP[stage.status]}>
                  {stage.status}
                </Badge>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Assigned: <strong className="text-slate-700">{stage.assignedPerson}</strong>
                {stage.decision ? ` · Decision: ${stage.decision}` : ''}
                {stage.timestamp ? ` · ${formatDateTime(stage.timestamp)}` : ''}
              </p>
              {stage.comments ? (
                <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-700">
                  {stage.comments}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}

      {/* 5. Final Decision */}
      <div className="relative flex gap-3 border-l-2 border-slate-200 pl-4">
        <div className="mt-0.5 shrink-0">
          {record.status === 'Approved' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : record.status === 'Rejected' ? (
            <XCircle className="h-4 w-4 text-rose-600" />
          ) : (
            <Clock className="h-4 w-4 text-slate-400" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900">
              5. Final Decision
            </p>
            <Badge variant={finalStatusBadge}>
              {record.status === 'Approved'
                ? 'Completed'
                : record.status === 'Rejected'
                  ? 'Rejected'
                  : 'Pending'}
            </Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {record.status === 'Approved'
              ? 'All required approval stages completed; ready for disbursement.'
              : record.status === 'Rejected'
                ? 'Workflow terminated; invoice held from settlement.'
                : `Awaiting completion at ${record.currentLevel}.`}
          </p>
        </div>
      </div>
    </div>
  );
}
