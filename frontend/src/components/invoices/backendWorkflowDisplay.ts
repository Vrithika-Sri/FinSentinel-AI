import type { BadgeVariant } from '../ui/Badge';
import type {
  BackendFindingSeverity,
  BackendWorkflowStatus,
} from '../../types/backend';

export const BACKEND_WORKFLOW_STATUS_OPTIONS: BackendWorkflowStatus[] = [
  'submitted',
  'running',
  'correction_required',
  'pending_approval',
  'held',
  'validated',
  'approved',
  'rejected',
  'failed',
];

export const WORKFLOW_STATUS_META: Record<
  BackendWorkflowStatus,
  { label: string; shortLabel: string; variant: BadgeVariant; summary: string }
> = {
  submitted: {
    label: 'Submitted (Not Analyzed)',
    shortLabel: 'submitted',
    variant: 'info',
    summary:
      'Document has been persisted by FastAPI. Click Start Analysis to run multi-agent checks.',
  },
  running: {
    label: 'Analysis Running',
    shortLabel: 'running',
    variant: 'info',
    summary:
      'Workflow analysis is currently executing on the backend. Refresh status to inspect completion.',
  },
  correction_required: {
    label: 'Correction Required',
    shortLabel: 'correction_required',
    variant: 'warning',
    summary:
      'Required business fields were missing during analysis. Submit a corrected new case to re-evaluate.',
  },
  pending_approval: {
    label: 'Pending Approval',
    shortLabel: 'pending_approval',
    variant: 'indigo',
    summary:
      'Workflow requires human approval review. Approval decisions are not connected yet.',
  },
  held: {
    label: 'Held (High Risk)',
    shortLabel: 'held',
    variant: 'danger',
    summary:
      'High-risk findings triggered a hold requiring authorized review. Approval decisions are not connected yet.',
  },
  validated: {
    label: 'Validated',
    shortLabel: 'validated',
    variant: 'success',
    summary: 'Backend workflow checks completed with no actionable exceptions.',
  },
  approved: {
    label: 'Approved',
    shortLabel: 'approved',
    variant: 'success',
    summary: 'Workflow carries a recorded approval decision.',
  },
  rejected: {
    label: 'Rejected',
    shortLabel: 'rejected',
    variant: 'danger',
    summary: 'Workflow carries a recorded rejection decision.',
  },
  failed: {
    label: 'Failed',
    shortLabel: 'failed',
    variant: 'danger',
    summary:
      'Analysis run completed with status=failed. Review the reason and audit entries for investigation.',
  },
};

export const FINDING_SEVERITY_VARIANT: Record<
  BackendFindingSeverity,
  BadgeVariant
> = {
  info: 'info',
  warning: 'warning',
  high: 'danger',
};

export function formatBackendTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}
