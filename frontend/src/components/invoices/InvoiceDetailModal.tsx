import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  formatDateTime,
  formatFileSize,
  formatINR,
  formatShortDate,
} from '../../services/formatters';
import type {
  ManagedInvoice,
  ManagedInvoiceStatus,
  RiskLevel,
} from '../../types/finance';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

const STATUS_BADGE_MAP: Record<ManagedInvoiceStatus, BadgeVariant> = {
  Processed: 'success',
  Pending: 'warning',
  Failed: 'danger',
};

const RISK_BADGE_MAP: Record<RiskLevel, BadgeVariant> = {
  Low: 'success',
  Medium: 'warning',
  High: 'danger',
};

interface InvoiceDetailModalProps {
  invoice: ManagedInvoice | null;
  onClose: () => void;
}

export function InvoiceDetailModal({
  invoice,
  onClose,
}: InvoiceDetailModalProps) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!invoice) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [invoice, onClose]);

  if (!invoice) {
    return null;
  }

  const isUploadedPdf =
    Boolean(invoice.documentUrl) &&
    (invoice.documentMimeType === 'application/pdf' ||
      invoice.documentName?.toLowerCase().endsWith('.pdf'));

  const isUploadedImage = Boolean(invoice.documentUrl) && !isUploadedPdf;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Invoice details for ${invoice.id}`}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600">
                {invoice.id}
              </span>
              <Badge variant={STATUS_BADGE_MAP[invoice.processingStatus]} dot>
                {invoice.processingStatus}
              </Badge>
              <Badge variant={RISK_BADGE_MAP[invoice.riskLevel]}>
                {invoice.riskLevel} Risk ({invoice.riskScore}/100)
              </Badge>
            </div>
            <h2 className="mt-1 truncate text-lg font-semibold text-slate-900">
              {invoice.vendor}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice details"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left Column: B. Document Preview */}
          <div className="flex flex-col space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Document Preview
              </h3>
              {invoice.documentName ? (
                <span className="max-w-[200px] truncate text-[11px] text-slate-500">
                  {invoice.documentName}
                  {invoice.documentSizeBytes
                    ? ` (${formatFileSize(invoice.documentSizeBytes)})`
                    : ''}
                </span>
              ) : (
                <Badge variant="neutral">Sample Placeholder</Badge>
              )}
            </div>

            {isUploadedPdf && invoice.documentUrl ? (
              <div className="flex min-h-[380px] flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <iframe
                  src={invoice.documentUrl}
                  title={`Preview of ${invoice.documentName ?? invoice.id}`}
                  className="h-full min-h-[380px] w-full flex-1"
                />
              </div>
            ) : isUploadedImage && invoice.documentUrl ? (
              <div className="flex min-h-[380px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                <img
                  src={invoice.documentUrl}
                  alt={`Uploaded invoice ${invoice.documentName ?? invoice.id}`}
                  className="max-h-[420px] w-auto rounded-lg object-contain shadow-xs"
                />
              </div>
            ) : (
              /* Sample Document Preview Placeholder */
              <div className="flex min-h-[380px] flex-1 flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Tax Invoice (Sample Preview)
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {invoice.vendor}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        GSTIN: {invoice.gstin}
                      </p>
                    </div>
                    <FileText className="h-5 w-5 text-slate-400" />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400">
                        Invoice No.
                      </span>
                      <p className="font-mono font-semibold text-slate-800">
                        {invoice.id}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400">
                        PO Reference
                      </span>
                      <p className="font-mono font-semibold text-slate-800">
                        {invoice.poNumber}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400">
                        Invoice Date
                      </span>
                      <p className="font-medium text-slate-700">
                        {formatShortDate(invoice.invoiceDate)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400">
                        Due Date
                      </span>
                      <p className="font-medium text-slate-700">
                        {formatShortDate(invoice.dueDate)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-1.5 border-t border-slate-100 pt-3 text-xs tabular-nums">
                    <div className="flex justify-between text-slate-500">
                      <span>Taxable Subtotal</span>
                      <span>{formatINR(invoice.subtotalAmount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>GST / Tax Amount</span>
                      <span>{formatINR(invoice.taxAmount)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-semibold text-slate-900">
                      <span>Grand Total</span>
                      <span>{formatINR(invoice.totalAmount)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                  <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    Sample document placeholder shown because this is a preloaded
                    mock record. Upload a PDF or image to view an actual file.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: A. Invoice Info, C. Extraction Results, D. Processing Info */}
          <div className="space-y-5 lg:col-span-7">
            {/* A. Invoice Information */}
            <section aria-label="Invoice Information">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                A. Invoice Information
              </h3>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-slate-500">
                    Invoice Number
                  </span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                    {invoice.id}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-[11px] text-slate-500">Vendor</span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900">
                    {invoice.vendor}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">
                    Invoice Date
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800 tabular-nums">
                    {formatShortDate(invoice.invoiceDate)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Due Date</span>
                  <p className="mt-0.5 text-xs font-medium text-slate-800 tabular-nums">
                    {formatShortDate(invoice.dueDate)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">GSTIN</span>
                  <p className="mt-0.5 font-mono text-xs font-medium text-slate-800">
                    {invoice.gstin}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">PO Number</span>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                    {invoice.poNumber}
                  </p>
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <span className="text-[11px] text-slate-500">
                    Total Amount
                  </span>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {formatINR(invoice.totalAmount)}
                  </p>
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <span className="text-[11px] text-slate-500">Tax Amount</span>
                  <p className="mt-0.5 text-sm font-semibold text-slate-800 tabular-nums">
                    {formatINR(invoice.taxAmount)}
                  </p>
                </div>
              </div>
            </section>

            {/* C. Extraction Results */}
            <section aria-label="Extraction Results">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-500" />
                  C. Extraction Results
                </h3>
                <Badge variant="warning">Sample Data · OCR Not Connected</Badge>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="divide-y divide-slate-100">
                  {invoice.extractedFields.map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col justify-between gap-1 px-4 py-2.5 sm:flex-row sm:items-center"
                    >
                      <span className="text-xs font-medium text-slate-500">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-slate-900">
                          {item.value}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {item.confidence}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* D. Processing Information */}
            <section aria-label="Processing Information">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                D. Processing Information
              </h3>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Upload Status
                    </span>
                    <div className="mt-1">
                      <Badge
                        variant={
                          invoice.uploadStatus === 'Uploaded' ? 'info' : 'neutral'
                        }
                      >
                        {invoice.uploadStatus}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Processing Status
                    </span>
                    <div className="mt-1 flex items-center gap-1.5">
                      {invoice.processingStatus === 'Processed' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : invoice.processingStatus === 'Failed' ? (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-amber-600" />
                      )}
                      <span className="text-xs font-semibold text-slate-900">
                        {invoice.processingStatus}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500">
                      Last Updated
                    </span>
                    <p className="mt-1 text-xs font-medium text-slate-800 tabular-nums">
                      {formatDateTime(invoice.lastUpdated)}
                    </p>
                  </div>
                </div>

                {invoice.processingNotes ? (
                  <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
                    {invoice.processingNotes}
                  </p>
                ) : null}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <span className="text-xs text-slate-500">
            Frontend simulation view — backend approval and OCR services not
            connected.
          </span>
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            {invoice.processingStatus === 'Failed' ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  navigate('/exceptions');
                }}
              >
                Inspect in Exceptions
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  navigate('/approvals');
                }}
              >
                Review in Approvals
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
