import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  FileText,
  History,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDateTime, formatShortDate } from '../../services/formatters';
import type {
  FraudAlertRecord,
  FraudAlertStatus,
  FraudRiskTier,
  InvoiceRiskAssessment,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

const SEVERITY_BADGE_MAP: Record<FraudRiskTier, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'indigo',
  Critical: 'danger',
};

const STATUS_BADGE_MAP: Record<FraudAlertStatus, BadgeVariant> = {
  Open: 'warning',
  Investigating: 'info',
  Escalated: 'danger',
  Resolved: 'success',
};

interface FraudInvestigationModalProps {
  alert: FraudAlertRecord | null;
  assessment: InvoiceRiskAssessment | null;
  onClose: () => void;
  onStatusChange: (
    alertId: string,
    newStatus: FraudAlertStatus,
    note?: string,
  ) => void;
  onAddNote: (alertId: string, note: string) => void;
  onJumpToVendorSection: () => void;
}

export function FraudInvestigationModal({
  alert,
  assessment,
  onClose,
  onStatusChange,
  onAddNote,
  onJumpToVendorSection,
}: FraudInvestigationModalProps) {
  const navigate = useNavigate();
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!alert) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [alert, onClose]);

  if (!alert) {
    return null;
  }

  const handleDecision = (nextStatus: FraudAlertStatus) => {
    const trimmed = noteText.trim();
    onStatusChange(alert.id, nextStatus, trimmed || undefined);
    setNoteText('');
    setNoteError(null);
    setFeedback(
      `Alert status updated to "${nextStatus}" in local session state.`,
    );
  };

  const handleSaveNote = () => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      setNoteError('Please enter an investigation note before saving.');
      return;
    }
    onAddNote(alert.id, trimmed);
    setNoteText('');
    setNoteError(null);
    setFeedback('Investigation note added to local alert history.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Investigate fraud alert ${alert.id}`}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600">
                {alert.id}
              </span>
              <Badge variant={SEVERITY_BADGE_MAP[alert.severity]}>
                {alert.severity} ({alert.riskScore}/100)
              </Badge>
              <Badge variant={STATUS_BADGE_MAP[alert.status]} dot>
                {alert.status}
              </Badge>
              <Badge variant="neutral">Simulated Rule Alert</Badge>
            </div>
            <h2 className="mt-1 truncate text-lg font-semibold text-slate-900">
              {alert.vendorName} — {alert.category}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close fraud investigation modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left 7 Columns */}
          <div className="space-y-5 lg:col-span-7">
            {/* A. Alert Information */}
            <section aria-label="Alert Information">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                A. Alert Information
              </h3>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <div>
                  <span className="text-[11px] text-slate-500">Alert ID</span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                    {alert.id}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Invoice ID</span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-blue-600">
                    {alert.invoiceId}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Detection Date
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800 tabular-nums">
                    {formatShortDate(alert.detectionDate)}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-slate-500">Vendor</span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900">
                    {alert.vendorName}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Risk Score</span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                    {alert.riskScore} / 100
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Severity</span>
                  <div className="mt-1">
                    <Badge variant={SEVERITY_BADGE_MAP[alert.severity]}>
                      {alert.severity}
                    </Badge>
                  </div>
                </div>
              </div>
              <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs leading-relaxed text-amber-950">
                {alert.summary}
              </p>
            </section>

            {/* B. Risk Breakdown */}
            <section aria-label="Risk Breakdown">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                B. Risk Breakdown (Rule Weights & Contributions)
              </h3>
              {assessment ? (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                  {assessment.factors.map((factor) => (
                    <div
                      key={factor.id}
                      className="rounded-lg border border-slate-100 bg-slate-50/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          {factor.label}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          +{factor.points} / {factor.maxWeight} wt
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {factor.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                  Factor breakdown not available for this sample record.
                </div>
              )}
            </section>

            {/* C. Related Transactions */}
            <section aria-label="Related Transactions">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                C. Related Transactions & References
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Related Invoices
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {alert.relatedInvoiceIds.map((invId) => (
                      <span
                        key={invId}
                        className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700"
                      >
                        {invId}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Duplicate References
                  </p>
                  {alert.duplicateRefs.length > 0 ? (
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                      {alert.duplicateRefs.map((ref) => (
                        <li key={ref} className="font-mono text-[11px]">
                          {ref}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-xs text-slate-400">
                      No duplicate matches
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Associated Exceptions
                  </p>
                  {alert.associatedExceptionIds.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {alert.associatedExceptionIds.map((excId) => (
                        <button
                          key={excId}
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate('/exceptions');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          {excId}
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-slate-400">
                      None linked yet
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Right 5 Columns: D. Recommended Actions & E. Investigation History */}
          <div className="flex flex-col space-y-5 lg:col-span-5">
            {/* D. Recommended Actions */}
            <section
              aria-label="Recommended Actions"
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                D. Recommended Actions
              </h3>

              <ul className="mt-2.5 space-y-1.5">
                {alert.recommendedActions.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-2 border-t border-slate-200 pt-3.5">
                <label
                  htmlFor="fraud-investigation-note"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Investigation Notes
                </label>
                <textarea
                  id="fraud-investigation-note"
                  rows={3}
                  value={noteText}
                  onChange={(e) => {
                    setNoteText(e.target.value);
                    if (noteError) {
                      setNoteError(null);
                    }
                  }}
                  placeholder="Record verification call outcome, vendor response, or hold rationale..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                />
                {noteError ? (
                  <p className="text-xs text-rose-600">{noteError}</p>
                ) : null}
                <div className="flex justify-end">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<MessageSquarePlus className="h-3.5 w-3.5" />}
                    onClick={handleSaveNote}
                  >
                    Add Investigation Note
                  </Button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-200 pt-3.5 sm:grid-cols-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<FileText className="h-3.5 w-3.5 text-blue-600" />}
                  onClick={() => {
                    onClose();
                    navigate('/invoices');
                  }}
                >
                  Review Invoice
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Building2 className="h-3.5 w-3.5 text-indigo-600" />}
                  onClick={() => {
                    onClose();
                    onJumpToVendorSection();
                  }}
                >
                  Investigate Vendor
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                  disabled={alert.status === 'Investigating'}
                  onClick={() => handleDecision('Investigating')}
                >
                  Mark Investigating
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ShieldAlert className="h-3.5 w-3.5 text-rose-600" />}
                  disabled={alert.status === 'Escalated'}
                  onClick={() => handleDecision('Escalated')}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  Escalate for Approval
                </Button>
              </div>

              <div className="mt-2">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  disabled={alert.status === 'Resolved'}
                  onClick={() => handleDecision('Resolved')}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500"
                >
                  Mark as Resolved
                </Button>
              </div>

              {feedback ? (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                >
                  <Send className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{feedback}</span>
                </div>
              ) : null}
            </section>

            {/* E. Investigation History */}
            <section
              aria-label="Investigation History"
              className="flex-1 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <History className="h-3.5 w-3.5 text-indigo-600" />
                  E. Investigation History
                </h3>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {alert.investigationHistory.length} entries
                </span>
              </div>

              <div className="space-y-3">
                {[...alert.investigationHistory].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="relative border-l-2 border-slate-200 pl-3.5 pb-1"
                  >
                    <span className="absolute top-1 -left-[5px] h-2 w-2 rounded-full bg-blue-600" />
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-900">
                        {entry.action}
                      </span>
                      <Badge variant={STATUS_BADGE_MAP[entry.statusAfter]}>
                        {entry.statusAfter}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {entry.actor} · {formatDateTime(entry.timestamp)}
                    </p>
                    {entry.note ? (
                      <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-700">
                        {entry.note}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <span className="text-xs text-slate-500">
            Local state simulation — no live GST portal, ML model, or backend
            API connected.
          </span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
