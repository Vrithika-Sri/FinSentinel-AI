import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  History,
  Info,
  MessageSquarePlus,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatDateTime,
  formatINR,
  formatShortDate,
} from '../../services/formatters';
import type {
  ExceptionRecord,
  ExceptionResolutionStatus,
  ExceptionSeverity,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

const SEVERITY_BADGE_MAP: Record<ExceptionSeverity, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'indigo',
  Low: 'info',
};

const STATUS_BADGE_MAP: Record<ExceptionResolutionStatus, BadgeVariant> = {
  Open: 'warning',
  'Under Review': 'info',
  Resolved: 'success',
  Rejected: 'danger',
};

interface ExceptionInvestigationModalProps {
  exception: ExceptionRecord | null;
  onClose: () => void;
  onStatusChange: (
    exceptionId: string,
    newStatus: ExceptionResolutionStatus,
    note?: string,
  ) => void;
  onAddNote: (exceptionId: string, note: string) => void;
}

export function ExceptionInvestigationModal({
  exception,
  onClose,
  onStatusChange,
  onAddNote,
}: ExceptionInvestigationModalProps) {
  const [noteText, setNoteText] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    if (!exception) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [exception, onClose]);

  if (!exception) {
    return null;
  }

  const handleStatusUpdate = (nextStatus: ExceptionResolutionStatus) => {
    const trimmed = noteText.trim();
    onStatusChange(exception.id, nextStatus, trimmed || undefined);
    setNoteText('');
    setNoteError(null);
    setActionFeedback(
      `Status updated to "${nextStatus}" and recorded in local investigation history.`,
    );
  };

  const handleNoteSubmit = () => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      setNoteError('Please enter an investigation note before saving.');
      return;
    }
    onAddNote(exception.id, trimmed);
    setNoteText('');
    setNoteError(null);
    setActionFeedback('Investigation note added to local case history.');
  };

  const fc = exception.financialComparison;
  const docs = exception.supportingDocuments;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Investigate exception ${exception.id}`}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600">
                {exception.id}
              </span>
              <Badge variant={SEVERITY_BADGE_MAP[exception.severity]}>
                {exception.severity} Severity
              </Badge>
              <Badge variant={STATUS_BADGE_MAP[exception.resolutionStatus]} dot>
                {exception.resolutionStatus}
              </Badge>
              <Badge variant="neutral">Sample Exception Data</Badge>
            </div>
            <h2 className="mt-1 truncate text-lg font-semibold text-slate-900">
              {exception.vendorName} — {exception.category}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close investigation modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left 7 Columns: Information, Financial Comparison, Detection, Docs, Resolution */}
          <div className="space-y-5 lg:col-span-7">
            {/* A. Exception Information */}
            <section aria-label="Exception Information">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                A. Exception Information
              </h3>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <div>
                  <span className="text-[11px] text-slate-500">
                    Exception ID
                  </span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                    {exception.id}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Invoice ID</span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-blue-600">
                    {exception.invoiceId}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Detection Date
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800 tabular-nums">
                    {formatShortDate(exception.detectionDate)}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-slate-500">Vendor</span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900">
                    {exception.vendorName}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Category</span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800">
                    {exception.category}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Severity</span>
                  <div className="mt-1">
                    <Badge variant={SEVERITY_BADGE_MAP[exception.severity]}>
                      {exception.severity}
                    </Badge>
                  </div>
                </div>
              </div>
            </section>

            {/* B. Financial Comparison */}
            <section aria-label="Financial Comparison">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                B. Financial Comparison
              </h3>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="grid grid-cols-2 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x">
                  <div className="p-3.5">
                    <span className="text-[11px] text-slate-500">
                      Invoice Amount
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatINR(fc.invoiceAmount)}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <span className="text-[11px] text-slate-500">
                      Purchase Order Amount
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {fc.purchaseOrderAmount !== null
                        ? formatINR(fc.purchaseOrderAmount)
                        : 'Missing PO'}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <span className="text-[11px] text-slate-500">
                      Goods Receipt Amount
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {fc.goodsReceiptAmount !== null
                        ? formatINR(fc.goodsReceiptAmount)
                        : 'Missing GRN'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center">
                  <div className="text-xs text-slate-600">
                    <span>Tax Amount: </span>
                    <strong className="text-slate-900 tabular-nums">
                      {formatINR(fc.taxAmount)}
                    </strong>{' '}
                    <span className="text-slate-500">({fc.gstRateLabel})</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500">Difference Detected:</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        fc.differenceDetected > 0
                          ? 'text-rose-600'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatINR(fc.differenceDetected)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* C. Detection Explanation */}
            <section aria-label="Detection Explanation">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  C. Detection Explanation
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Info className="h-3 w-3" />
                  Simulated rule output (no live AI/backend)
                </span>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs leading-relaxed text-amber-950">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <p>{exception.detectionExplanation}</p>
                </div>
              </div>
            </section>

            {/* D. Supporting Documents */}
            <section aria-label="Supporting Documents">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                D. Supporting Documents (Sample References)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <FileText className="h-3.5 w-3.5 text-blue-600" />
                    Invoice Record
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-slate-900">
                    {docs.invoiceRef}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    GSTIN: {docs.vendorGstin}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" />
                    Purchase Order
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-slate-900">
                    {docs.poRef}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {docs.poStatus}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" />
                    Goods Receipt (GRN)
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-slate-900">
                    {docs.grnRef}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {docs.grnStatus}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Cost Center: <strong className="text-slate-700">{docs.costCenter}</strong>
              </p>
            </section>

            {/* E. Recommended Resolution */}
            <section aria-label="Recommended Resolution">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                E. Recommended Resolution
              </h3>
              <ul className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                {exception.recommendedResolution.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right 5 Columns: F. Investigation Status, Human Review Actions & History */}
          <div className="flex flex-col space-y-5 lg:col-span-5">
            {/* F. Investigation Status & Human Review Actions */}
            <section
              aria-label="Investigation Status and Human Review Actions"
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  F. Investigation Status
                </h3>
                <Badge
                  variant={STATUS_BADGE_MAP[exception.resolutionStatus]}
                  dot
                >
                  {exception.resolutionStatus}
                </Badge>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {(
                  [
                    'Open',
                    'Under Review',
                    'Resolved',
                    'Rejected',
                  ] as ExceptionResolutionStatus[]
                ).map((stage) => {
                  const isCurrent = exception.resolutionStatus === stage;
                  return (
                    <div
                      key={stage}
                      className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium ${
                        isCurrent
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-400'
                      }`}
                    >
                      {stage}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 space-y-2.5">
                <label
                  htmlFor="investigation-note-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Investigation Notes
                </label>
                <textarea
                  id="investigation-note-input"
                  rows={3}
                  value={noteText}
                  onChange={(e) => {
                    setNoteText(e.target.value);
                    if (noteError) {
                      setNoteError(null);
                    }
                  }}
                  placeholder="Document variance verification, vendor correspondence, or override rationale..."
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
                    onClick={handleNoteSubmit}
                  >
                    Add Investigation Note
                  </Button>
                </div>
              </div>

              {/* Decision Buttons */}
              <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Human Review Decision
                </p>
                <div className="flex flex-col gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Clock className="h-3.5 w-3.5 text-blue-600" />}
                    disabled={exception.resolutionStatus === 'Under Review'}
                    onClick={() => handleStatusUpdate('Under Review')}
                    className="w-full justify-start"
                  >
                    Mark as Under Review
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    disabled={exception.resolutionStatus === 'Resolved'}
                    onClick={() => handleStatusUpdate('Resolved')}
                    className="w-full justify-start bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500"
                  >
                    Resolve Exception
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<XCircle className="h-3.5 w-3.5 text-rose-600" />}
                    disabled={exception.resolutionStatus === 'Rejected'}
                    onClick={() => handleStatusUpdate('Rejected')}
                    className="w-full justify-start border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                  >
                    Reject Exception
                  </Button>
                </div>
              </div>

              {actionFeedback ? (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                >
                  <Send className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{actionFeedback}</span>
                </div>
              ) : null}
            </section>

            {/* Local Investigation History Timeline */}
            <section
              aria-label="Investigation History"
              className="flex-1 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <History className="h-3.5 w-3.5 text-indigo-600" />
                  Investigation History
                </h3>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {exception.investigationHistory.length}{' '}
                  {exception.investigationHistory.length === 1
                    ? 'entry'
                    : 'entries'}
                </span>
              </div>

              <div className="space-y-3">
                {[...exception.investigationHistory]
                  .reverse()
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="relative border-l-2 border-slate-200 pl-3.5 pb-1"
                    >
                      <span className="absolute top-1 -left-[5px] h-2 w-2 rounded-full bg-indigo-500" />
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
            Changes update local session state only (backend persistence not
            connected).
          </span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close Investigation
          </Button>
        </div>
      </div>
    </div>
  );
}
