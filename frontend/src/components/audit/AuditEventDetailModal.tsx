import {
  ArrowUpRight,
  Cpu,
  Info,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDateTime } from '../../services/formatters';
import type {
  AuditEvent,
  AuditEventStatus,
  AuditEventValue,
  AuditSeverity,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

const SEVERITY_BADGE_MAP: Record<AuditSeverity, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'indigo',
  Low: 'info',
  Informational: 'neutral',
};

const STATUS_BADGE_MAP: Record<AuditEventStatus, BadgeVariant> = {
  Success: 'success',
  Failed: 'danger',
  Pending: 'warning',
};

function StructuredValueBlock({
  label,
  value,
}: {
  label: string;
  value?: AuditEventValue;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      {value === undefined ? (
        <p className="text-xs text-slate-400">Not recorded</p>
      ) : typeof value === 'string' ? (
        <p className="font-mono text-xs text-slate-800">{value}</p>
      ) : (
        <dl className="space-y-1.5 text-xs">
          {Object.entries(value).map(([k, v]) => (
            <div
              key={k}
              className="flex items-start justify-between gap-3 border-b border-slate-100 pb-1 last:border-b-0 last:pb-0"
            >
              <dt className="font-mono text-[11px] text-slate-500">{k}</dt>
              <dd className="text-right font-mono text-[11px] font-semibold text-slate-900">
                {String(v)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

interface AuditEventDetailModalProps {
  event: AuditEvent | null;
  onClose: () => void;
}

export function AuditEventDetailModal({
  event,
  onClose,
}: AuditEventDetailModalProps) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!event) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, onClose]);

  if (!event) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Audit event details ${event.id}`}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600">
                {event.id}
              </span>
              <Badge variant={SEVERITY_BADGE_MAP[event.severity]}>
                {event.severity}
              </Badge>
              <Badge variant={STATUS_BADGE_MAP[event.status]} dot>
                {event.status}
              </Badge>
              <Badge variant={event.origin === 'Live Session' ? 'info' : 'neutral'}>
                {event.origin}
              </Badge>
            </div>
            <h2 className="mt-1 truncate text-lg font-semibold text-slate-900">
              {event.eventType} — {event.action}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit event detail modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto p-6">
          {/* Event Information */}
          <section aria-label="Event Information">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Event Information
            </h3>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs leading-relaxed font-medium text-slate-900">
                {event.description}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-slate-500">Module</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {event.module}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Action</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {event.action}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Timestamp</span>
                  <p className="mt-0.5 font-medium text-slate-800 tabular-nums">
                    {formatDateTime(event.timestamp)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Origin</span>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {event.origin}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Actor & Affected Entity */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Actor Information */}
            <section aria-label="Actor Information">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
                Actor Information
              </h3>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500">Actor Name</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {event.actorName}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Actor ID</span>
                  <p className="mt-0.5 font-mono text-slate-800">
                    {event.actorId}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Role</span>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {event.actorRole}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Actor Type</span>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {event.actorType}
                  </p>
                </div>
              </div>
            </section>

            {/* Affected Entity */}
            <section aria-label="Affected Entity">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <ShieldAlert className="h-3.5 w-3.5 text-blue-600" />
                Affected Entity
              </h3>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500">Entity Type</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {event.entityType}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Entity ID</span>
                  <p className="mt-0.5 font-mono font-semibold text-blue-600">
                    {event.entityId}
                  </p>
                </div>
                {event.invoiceId ? (
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Invoice ID
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/invoices');
                      }}
                      className="mt-0.5 flex cursor-pointer items-center gap-1 font-mono font-semibold text-blue-600 hover:underline"
                    >
                      {event.invoiceId}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
                {event.exceptionId ? (
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Exception ID
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/exceptions');
                      }}
                      className="mt-0.5 flex cursor-pointer items-center gap-1 font-mono font-semibold text-amber-700 hover:underline"
                    >
                      {event.exceptionId}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
                {event.fraudAlertId ? (
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Fraud Alert ID
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/fraud-risk');
                      }}
                      className="mt-0.5 flex cursor-pointer items-center gap-1 font-mono font-semibold text-rose-700 hover:underline"
                    >
                      {event.fraudAlertId}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
                {event.approvalId ? (
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Approval ID
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/approvals');
                      }}
                      className="mt-0.5 flex cursor-pointer items-center gap-1 font-mono font-semibold text-indigo-700 hover:underline"
                    >
                      {event.approvalId}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* Change Details */}
          <section aria-label="Change Details">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Change Details
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <StructuredValueBlock
                label="Previous Value"
                value={event.previousValue}
              />
              <StructuredValueBlock
                label="New Value"
                value={event.newValue}
              />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[11px] text-slate-500">
                  Reason / Comment
                </span>
                <p className="mt-0.5 leading-relaxed text-slate-800">
                  {event.reason ?? 'No additional comment recorded.'}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-slate-500">
                  Event Source
                </span>
                <p className="mt-0.5 font-medium text-slate-800">
                  {event.source}
                </p>
              </div>
            </div>
          </section>

          {/* Technical Details (Simulated) */}
          <section aria-label="Simulated Technical Details">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Cpu className="h-3.5 w-3.5 text-slate-500" />
                Technical Details
              </h3>
              <Badge variant="neutral">Simulated Client Metadata</Badge>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-[11px] text-slate-500">
                    IP Address (Simulated)
                  </span>
                  <p className="mt-0.5 font-mono text-slate-800">
                    {event.ipAddress}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Source Module
                  </span>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {event.module}
                  </p>
                </div>
              </div>

              {event.metadata ? (
                <StructuredValueBlock
                  label="Event Metadata"
                  value={event.metadata}
                />
              ) : null}

              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  Simulated frontend telemetry only. Not backed by a tamper-proof
                  server log store.
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <span className="text-xs text-slate-500">
            Client-side simulated audit record
          </span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close Details
          </Button>
        </div>
      </div>
    </div>
  );
}
