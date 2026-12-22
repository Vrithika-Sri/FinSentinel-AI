import { Download, Filter, History, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAudit } from '../../context/useAudit';
import { describeStageTransition } from '../../services/financeService';
import { formatDateTime } from '../../services/formatters';
import type {
  ApprovalDecision,
  ApprovalHistoryEntry,
  ApprovalRecord,
  ApprovalStatus,
  ApproverRole,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';

const STATUS_BADGE_MAP: Record<ApprovalStatus, BadgeVariant> = {
  Pending: 'info',
  Approved: 'success',
  Rejected: 'danger',
  'Changes Requested': 'indigo',
  Escalated: 'warning',
};

function escapeCsvCell(value: string): string {
  const escaped = value.replaceAll('"', '""');
  return `"${escaped}"`;
}

interface ApprovalHistoryTableProps {
  approvals: ApprovalRecord[];
}

export function ApprovalHistoryTable({ approvals }: ApprovalHistoryTableProps) {
  const { recordAuditEvent } = useAudit();
  const [actionFilter, setActionFilter] = useState<'All' | ApprovalDecision>(
    'All',
  );
  const [roleFilter, setRoleFilter] = useState<
    'All' | ApproverRole | 'System'
  >('All');
  const [dateFilter, setDateFilter] = useState('');

  const allEntries = useMemo<ApprovalHistoryEntry[]>(() => {
    return approvals
      .flatMap((record) => record.history)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [approvals]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (actionFilter !== 'All' && entry.action !== actionFilter) {
        return false;
      }
      if (roleFilter !== 'All' && entry.approverRole !== roleFilter) {
        return false;
      }
      if (dateFilter && entry.timestamp.slice(0, 10) !== dateFilter) {
        return false;
      }
      return true;
    });
  }, [allEntries, actionFilter, roleFilter, dateFilter]);

  const hasFilters =
    actionFilter !== 'All' || roleFilter !== 'All' || dateFilter !== '';

  const handleExportCsv = () => {
    const headers = [
      'Approval ID',
      'Invoice ID',
      'Action',
      'Stage',
      'Stage Transition',
      'Workflow Previous Status',
      'Workflow New Status',
      'Approver Name',
      'Approver Role',
      'Timestamp',
      'Comment / Reason',
    ];

    const rows = filteredEntries.map((entry) => {
      const stageInfo = describeStageTransition(entry);
      return [
        entry.approvalId,
        entry.invoiceId,
        entry.action,
        stageInfo.stageLabel,
        `${stageInfo.previousStageStatus} -> ${stageInfo.newStageStatus}`,
        entry.previousStatus,
        entry.newStatus,
        entry.approverName,
        entry.approverRole,
        entry.timestamp,
        entry.comment,
      ];
    });

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `finsentinel-approval-history-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    recordAuditEvent({
      eventType: 'APPROVAL_HISTORY_EXPORTED',
      module: 'Approval Workflow',
      action: 'Exported',
      description: `Exported ${filteredEntries.length} filtered approval audit history records to CSV.`,
      actorId: 'USR-FIN-002',
      actorName: 'Vrithika Sri',
      actorRole: 'Finance Controller',
      actorType: 'User',
      entityType: 'Audit Report',
      entityId: `APR-CSV-${new Date().toISOString().slice(0, 10)}`,
      newValue: { format: 'CSV', recordCount: filteredEntries.length },
      severity: 'Informational',
      status: 'Success',
      source: 'Phase 5 · Approval History Export',
    });
  };

  return (
    <Card>
      <CardHeader
        title="Approval History & Audit Trail"
        subtitle="Chronological decision log across all multi-level approval workflows"
        action={
          <Button
            variant="secondary"
            size="sm"
            disabled={filteredEntries.length === 0}
            icon={<Download className="h-3.5 w-3.5 text-blue-600" />}
            onClick={handleExportCsv}
          >
            Export CSV ({filteredEntries.length})
          </Button>
        }
      />

      {/* History Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Filters:
          </span>

          <select
            value={actionFilter}
            onChange={(e) =>
              setActionFilter(e.target.value as 'All' | ApprovalDecision)
            }
            aria-label="Filter history by action type"
            className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="All">All Actions</option>
            <option value="Submitted">Submitted</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Changes Requested">Changes Requested</option>
            <option value="Escalated">Escalated</option>
            <option value="Comment Added">Comment Added</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(
                e.target.value as 'All' | ApproverRole | 'System',
              )
            }
            aria-label="Filter history by approver role"
            className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="All">All Roles</option>
            <option value="Department Manager">Department Manager</option>
            <option value="Finance Controller">Finance Controller</option>
            <option value="CFO / Senior Finance Approver">
              CFO / Senior Finance Approver
            </option>
            <option value="System">System</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter history by date"
            className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          />

          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setActionFilter('All');
                setRoleFilter('All');
                setDateFilter('');
              }}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </button>
          ) : null}
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
          <History className="h-3.5 w-3.5 text-slate-400" />
          {filteredEntries.length} of {allEntries.length} events
        </span>
      </div>

      {/* History Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3">Approval ID</th>
              <th className="px-4 py-3">Invoice ID</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Stage &amp; Workflow Transition</th>
              <th className="px-4 py-3">Approver</th>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-5 py-3">Comment / Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-5 py-10 text-center text-slate-500"
                >
                  No approval history events match the selected filters.
                </td>
              </tr>
            ) : (
              filteredEntries.map((entry) => {
                const stageInfo = describeStageTransition(entry);
                const stageVariant: BadgeVariant =
                  stageInfo.newStageStatus === 'Approved' ||
                  stageInfo.newStageStatus === 'Submitted'
                    ? 'success'
                    : stageInfo.newStageStatus === 'Rejected'
                      ? 'danger'
                      : stageInfo.newStageStatus === 'Escalated'
                        ? 'warning'
                        : stageInfo.newStageStatus === 'Changes Requested'
                          ? 'indigo'
                          : 'neutral';

                return (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-3 font-mono font-semibold whitespace-nowrap text-slate-900">
                      {entry.approvalId}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium whitespace-nowrap text-blue-600">
                      {entry.invoiceId}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-800">
                      {entry.action}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-600">
                          {stageInfo.stageLabel}:
                        </span>
                        <Badge variant={stageVariant}>
                          {stageInfo.previousStageStatus} →{' '}
                          {stageInfo.newStageStatus}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span>Workflow:</span>
                        <Badge variant={STATUS_BADGE_MAP[entry.previousStatus]}>
                          {entry.previousStatus}
                        </Badge>
                        <span className="text-slate-400">→</span>
                        <Badge variant={STATUS_BADGE_MAP[entry.newStatus]}>
                          {entry.newStatus}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {entry.approverName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {entry.approverRole}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateTime(entry.timestamp)}
                    </td>
                    <td className="px-5 py-3">
                      <p className="max-w-md leading-relaxed text-slate-600">
                        {entry.comment}
                      </p>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
