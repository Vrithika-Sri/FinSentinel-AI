import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  FileText,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { financeService } from '../../services/financeService';
import { formatFileSize } from '../../services/formatters';
import type { ManagedInvoice, QueuedUploadItem } from '../../types/finance';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

const ALLOWED_EXTENSIONS = new Set(['pdf', 'png', 'jpg', 'jpeg']);
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB client validation guard

function isSupportedInvoiceFile(file: File): { valid: boolean; reason?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mimeValid = file.type ? ALLOWED_MIME_TYPES.has(file.type) : false;
  const extValid = ALLOWED_EXTENSIONS.has(ext);

  if (!extValid && !mimeValid) {
    return {
      valid: false,
      reason: `Unsupported file type (${file.name}). Allowed formats: PDF, PNG, JPG, JPEG.`,
    };
  }
  if (file.type && !mimeValid && !extValid) {
    return {
      valid: false,
      reason: `Invalid MIME type for ${file.name}. Allowed formats: PDF, PNG, JPG, JPEG.`,
    };
  }
  if (file.size === 0) {
    return {
      valid: false,
      reason: `${file.name} appears to be empty (0 B).`,
    };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      reason: `${file.name} exceeds the 15 MB simulation limit.`,
    };
  }
  return { valid: true };
}

interface InvoiceUploadZoneProps {
  highlighted?: boolean;
  nextSequenceStart: number;
  onInvoicesUploaded: (newInvoices: ManagedInvoice[]) => void;
  onUploadValidationFailed?: (reason: string) => void;
}

export function InvoiceUploadZone({
  highlighted = false,
  nextSequenceStart,
  onInvoicesUploaded,
  onUploadValidationFailed,
}: InvoiceUploadZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueuedUploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );

  const enqueueFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) {
      return;
    }

    setErrorMessage(null);
    setConfirmationMessage(null);

    const errors: string[] = [];
    const accepted: QueuedUploadItem[] = [];

    Array.from(fileList).forEach((file) => {
      const check = isSupportedInvoiceFile(file);
      if (!check.valid) {
        if (check.reason) {
          errors.push(check.reason);
        }
        return;
      }

      const duplicate = queue.some(
        (item) => item.name === file.name && item.size === file.size,
      );
      if (duplicate) {
        errors.push(`${file.name} is already selected in the upload queue.`);
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      accepted.push({
        localId: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        name: file.name,
        size: file.size,
        mimeType:
          file.type ||
          (file.name.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : 'image/jpeg'),
        progress: 0,
        state: 'queued',
        previewUrl,
      });
    });

    if (errors.length > 0) {
      const combined = errors.join(' ');
      setErrorMessage(combined);
      onUploadValidationFailed?.(combined);
    }
    if (accepted.length > 0) {
      setQueue((prev) => [...prev, ...accepted]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    enqueueFiles(event.dataTransfer.files);
  };

  const handleRemoveFile = (localId: string) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target?.previewUrl && target.state !== 'completed') {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const handleClearQueue = () => {
    queue.forEach((item) => {
      if (item.previewUrl && item.state !== 'completed') {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    setQueue([]);
    setErrorMessage(null);
    setConfirmationMessage(null);
  };

  const simulateFileProgress = async (
    item: QueuedUploadItem,
    sequenceIndex: number,
  ): Promise<ManagedInvoice> => {
    const steps: { progress: number; state: QueuedUploadItem['state']; delay: number }[] =
      [
        { progress: 28, state: 'uploading', delay: 140 },
        { progress: 64, state: 'uploading', delay: 160 },
        { progress: 88, state: 'processing', delay: 180 },
        { progress: 100, state: 'completed', delay: 160 },
      ];

    for (const step of steps) {
      await new Promise((resolve) => setTimeout(resolve, step.delay));
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, progress: step.progress, state: step.state }
            : q,
        ),
      );
    }

    return financeService.createSimulatedUploadedInvoice(
      item.file,
      item.previewUrl ?? '',
      sequenceIndex,
    );
  };

  const handleConfirmUpload = async () => {
    const queuedItems = queue.filter((item) => item.state === 'queued');
    if (queuedItems.length === 0 || isUploading) {
      return;
    }

    setIsUploading(true);
    setErrorMessage(null);
    setConfirmationMessage(null);

    try {
      const createdInvoices: ManagedInvoice[] = [];
      for (let i = 0; i < queuedItems.length; i += 1) {
        const created = await simulateFileProgress(
          queuedItems[i],
          nextSequenceStart + i,
        );
        createdInvoices.push(created);
      }

      onInvoicesUploaded(createdInvoices);
      setConfirmationMessage(
        `${createdInvoices.length} invoice ${
          createdInvoices.length === 1 ? 'document' : 'documents'
        } uploaded (local simulation) and added to the ledger below. Click Inspect on any row to preview the document.`,
      );
    } catch {
      setErrorMessage(
        'Upload simulation encountered an unexpected error. Please retry.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const pendingCount = queue.filter((item) => item.state === 'queued').length;

  return (
    <Card
      className={
        highlighted ? 'border-blue-300 ring-2 ring-blue-500/15' : undefined
      }
    >
      <CardHeader
        title="Upload Vendor Invoices"
        subtitle="Drag and drop or browse PDF, PNG, JPG, or JPEG files (local frontend simulation — OCR/AI extraction not connected)"
        action={
          <Badge variant="info">PDF · PNG · JPG · JPEG</Badge>
        }
      />

      <div className="space-y-4 p-5">
        {/* Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          role="region"
          aria-label="Invoice drag and drop upload area"
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400/80 hover:bg-slate-50'
          }`}
        >
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-full ${
              isDragging
                ? 'bg-blue-100 text-blue-700'
                : 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200'
            }`}
          >
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </div>

          <p className="mt-3 text-sm font-semibold text-slate-900">
            {isDragging
              ? 'Drop invoice files to queue them'
              : 'Drag & drop invoice documents here'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supports multiple files up to 15 MB each · PDF, PNG, JPG, JPEG
          </p>

          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              onChange={(e) => enqueueFiles(e.target.files)}
              className="hidden"
              aria-label="Browse invoice files"
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Files
            </Button>
          </div>
        </div>

        {/* Validation / Upload Error */}
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error message"
              className="cursor-pointer rounded p-0.5 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Upload Confirmation */}
        {confirmationMessage ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{confirmationMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmationMessage(null)}
              aria-label="Dismiss confirmation message"
              className="cursor-pointer rounded p-0.5 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Queued / Uploading Files List */}
        {queue.length > 0 ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                Selected Files ({queue.length})
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isUploading}
                  onClick={handleClearQueue}
                >
                  Clear List
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={pendingCount === 0 || isUploading}
                  onClick={handleConfirmUpload}
                  icon={
                    isUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {isUploading
                    ? 'Simulating Upload...'
                    : `Confirm Upload (${pendingCount})`}
                </Button>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {queue.map((item) => {
                const isPdf =
                  item.mimeType === 'application/pdf' ||
                  item.name.toLowerCase().endsWith('.pdf');

                return (
                  <div
                    key={item.localId}
                    className="flex flex-col gap-2 py-2.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        {isPdf ? (
                          <FileText className="h-4 w-4 text-blue-600" />
                        ) : (
                          <FileImage className="h-4 w-4 text-indigo-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatFileSize(item.size)} ·{' '}
                          {item.state === 'queued' && 'Ready to upload'}
                          {item.state === 'uploading' &&
                            `Uploading (${item.progress}%)`}
                          {item.state === 'processing' &&
                            'Simulating ingestion checks...'}
                          {item.state === 'completed' && 'Uploaded (Simulated)'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:w-56 sm:justify-end">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            item.state === 'completed'
                              ? 'bg-emerald-500'
                              : 'bg-blue-600'
                          }`}
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>

                      <Badge
                        variant={
                          item.state === 'completed'
                            ? 'success'
                            : item.state === 'queued'
                              ? 'neutral'
                              : 'info'
                        }
                      >
                        {item.state === 'completed'
                          ? 'Done'
                          : `${item.progress}%`}
                      </Badge>

                      <button
                        type="button"
                        disabled={isUploading && item.state !== 'completed'}
                        onClick={() => handleRemoveFile(item.localId)}
                        aria-label={`Remove ${item.name}`}
                        className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
