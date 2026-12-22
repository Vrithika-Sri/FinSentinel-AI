import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileJson,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BackendApiError,
  WORKFLOW_ANALYSIS_TIMEOUT_MS,
  backendWorkflowService,
} from '../../services/backendWorkflowService';
import type {
  BackendAgentResult,
  BackendDocumentKind,
  BackendDocumentPayload,
  BackendVendorRisk,
  BackendWorkflowView,
  FastApiValidationItem,
} from '../../types/backend';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import {
  FINDING_SEVERITY_VARIANT,
  WORKFLOW_STATUS_META,
  formatBackendTimestamp,
} from './backendWorkflowDisplay';

interface FormState {
  kind: BackendDocumentKind;
  invoiceNumber: string;
  vendorId: string;
  employeeId: string;
  amount: string;
  currency: string;
  poAmount: string;
  poCurrency: string;
  documentRef: string;
  vendorRisk: BackendVendorRisk;
  paymentDetailsChanged: boolean;
  correlationId: string;
}

interface UiErrorState {
  title: string;
  message: string;
  kind: BackendApiError['kind'] | 'client';
  statusCode: number | null;
  correlationId: string | null;
  validationDetails: FastApiValidationItem[];
}

const INITIAL_FORM_STATE: FormState = {
  kind: 'invoice',
  invoiceNumber: '',
  vendorId: '',
  employeeId: '',
  amount: '',
  currency: 'INR',
  poAmount: '',
  poCurrency: 'INR',
  documentRef: '',
  vendorRisk: 'unknown',
  paymentDetailsChanged: false,
  correlationId: '',
};

function optionalTrimmed(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function formatBackendError(error: unknown): UiErrorState {
  if (error instanceof BackendApiError) {
    const titleByKind: Record<BackendApiError['kind'], string> = {
      validation: 'Validation Error (HTTP 422)',
      conflict: 'Workflow State Conflict (HTTP 409)',
      not_found: 'Workflow Not Found (HTTP 404)',
      auth: 'Authentication / Permission Error',
      unavailable: 'Backend Service Unavailable (HTTP 503)',
      timeout: 'Request Timed Out',
      network: 'Network Connection Error',
      contract: 'Backend Contract Error',
      unknown: 'Backend Request Error',
    };

    return {
      title: titleByKind[error.kind],
      message: error.message,
      kind: error.kind,
      statusCode: error.statusCode,
      correlationId: error.correlationId,
      validationDetails: error.validationDetails,
    };
  }

  return {
    title: 'Unexpected Error',
    message:
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred while contacting the backend.',
    kind: 'unknown',
    statusCode: null,
    correlationId: null,
    validationDetails: [],
  };
}

interface BackendSubmissionPanelProps {
  onWorkflowChanged?: () => void;
}

export function BackendSubmissionPanel({
  onWorkflowChanged,
}: BackendSubmissionPanelProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [analysisElapsedSeconds, setAnalysisElapsedSeconds] = useState(0);

  const [savedWorkflowId, setSavedWorkflowId] = useState<string | null>(null);
  const [savedCorrelationId, setSavedCorrelationId] = useState<string | null>(
    null,
  );
  const [activeWorkflow, setActiveWorkflow] =
    useState<BackendWorkflowView | null>(null);

  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [timedOutAwaitingStatus, setTimedOutAwaitingStatus] = useState(false);
  const [errorState, setErrorState] = useState<UiErrorState | null>(null);

  useEffect(() => {
    if (!isAnalyzing) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      setAnalysisElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [isAnalyzing]);

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applySample = (preset: 'invoice' | 'high-risk' | 'expense') => {
    const suffix = String(Date.now()).slice(-4);
    setErrorState(null);

    if (preset === 'invoice') {
      setForm({
        kind: 'invoice',
        invoiceNumber: `INV-2026-${suffix}`,
        vendorId: 'VEND-APEX-001',
        employeeId: '',
        amount: '8500.00',
        currency: 'INR',
        poAmount: '8500.00',
        poCurrency: 'INR',
        documentRef: `ref://invoices/2026/INV-2026-${suffix}.json`,
        vendorRisk: 'low',
        paymentDetailsChanged: false,
        correlationId: `demo-inv-${suffix}`,
      });
      return;
    }

    if (preset === 'high-risk') {
      setForm({
        kind: 'invoice',
        invoiceNumber: `INV-RISK-${suffix}`,
        vendorId: 'VEND-UNVERIFIED-09',
        employeeId: '',
        amount: '245000.00',
        currency: 'INR',
        poAmount: '190000.00',
        poCurrency: 'INR',
        documentRef: `ref://invoices/2026/INV-RISK-${suffix}.json`,
        vendorRisk: 'high',
        paymentDetailsChanged: true,
        correlationId: `demo-risk-${suffix}`,
      });
      return;
    }

    setForm({
      kind: 'expense',
      invoiceNumber: '',
      vendorId: '',
      employeeId: `EMP-${suffix}`,
      amount: '4250.50',
      currency: 'INR',
      poAmount: '',
      poCurrency: '',
      documentRef: `ref://expenses/2026/EXP-${suffix}.json`,
      vendorRisk: 'unknown',
      paymentDetailsChanged: false,
      correlationId: `demo-exp-${suffix}`,
    });
  };

  const handleReset = () => {
    setForm(INITIAL_FORM_STATE);
    setSavedWorkflowId(null);
    setSavedCorrelationId(null);
    setActiveWorkflow(null);
    setSubmissionNotice(null);
    setStatusNotice(null);
    setTimedOutAwaitingStatus(false);
    setErrorState(null);
  };

  const buildPayload = (): BackendDocumentPayload => {
    const payload: BackendDocumentPayload = {
      kind: form.kind,
      vendor_risk: form.vendorRisk,
      payment_details_changed: form.paymentDetailsChanged,
    };

    const invoiceNumber = optionalTrimmed(form.invoiceNumber);
    const vendorId = optionalTrimmed(form.vendorId);
    const employeeId = optionalTrimmed(form.employeeId);
    const amount = optionalTrimmed(form.amount);
    const currency = optionalTrimmed(form.currency);
    const poAmount = optionalTrimmed(form.poAmount);
    const poCurrency = optionalTrimmed(form.poCurrency);
    const documentRef = optionalTrimmed(form.documentRef);

    if (invoiceNumber !== undefined) {
      payload.invoice_number = invoiceNumber;
    }
    if (vendorId !== undefined) {
      payload.vendor_id = vendorId;
    }
    if (employeeId !== undefined) {
      payload.employee_id = employeeId;
    }
    if (amount !== undefined) {
      payload.amount = amount;
    }
    if (currency !== undefined) {
      payload.currency = currency;
    }
    if (poAmount !== undefined) {
      payload.po_amount = poAmount;
    }
    if (poCurrency !== undefined) {
      payload.po_currency = poCurrency;
    }
    if (documentRef !== undefined) {
      payload.document_ref = documentRef;
    }

    return payload;
  };

  const handleSubmitDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || isAnalyzing || isCheckingStatus) {
      return;
    }

    setErrorState(null);
    setSubmissionNotice(null);
    setStatusNotice(null);

    const payload = buildPayload();
    const hasAnyIdentifierOrAmount = Boolean(
      payload.invoice_number ||
        payload.vendor_id ||
        payload.employee_id ||
        payload.amount ||
        payload.document_ref,
    );

    if (!hasAnyIdentifierOrAmount) {
      setErrorState({
        title: 'Document Details Required',
        message:
          form.kind === 'invoice'
            ? 'Enter invoice details (such as Invoice Number, Vendor ID, and Amount) or load a sample before submitting.'
            : 'Enter expense details (such as Employee ID and Amount) or load a sample before submitting.',
        kind: 'client',
        statusCode: null,
        correlationId: null,
        validationDetails: [],
      });
      return;
    }

    const customCorrelationId = optionalTrimmed(form.correlationId);
    setIsSubmitting(true);

    try {
      const created = await backendWorkflowService.submitDocument(
        payload,
        customCorrelationId ? { correlationId: customCorrelationId } : undefined,
      );

      setActiveWorkflow(created);
      setSavedWorkflowId(created.id);
      setSavedCorrelationId(created.correlation_id);
      setTimedOutAwaitingStatus(false);
      setSubmissionNotice(
        `Document submitted to FastAPI backend (HTTP 201) — not yet analyzed. Workflow ID: ${created.id}`,
      );
      onWorkflowChanged?.();
    } catch (error) {
      setErrorState(formatBackendError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchLatestWorkflowStatus = async (
    workflowId: string,
    reason: 'timeout' | 'conflict' | 'manual',
  ) => {
    setIsCheckingStatus(true);
    try {
      const latest = await backendWorkflowService.getWorkflowStatus(workflowId);
      setActiveWorkflow(latest);
      setSavedWorkflowId(latest.id);
      setSavedCorrelationId(latest.correlation_id);
      onWorkflowChanged?.();

      if (reason === 'timeout') {
        if (latest.status === 'submitted') {
          setTimedOutAwaitingStatus(false);
          setStatusNotice(
            'Workflow status fetched after timeout: status is still "submitted". You may try Start Analysis again.',
          );
        } else if (latest.status === 'running') {
          setTimedOutAwaitingStatus(true);
          setStatusNotice(
            'Workflow status fetched after timeout: analysis is still "running" on the backend. Refresh status before retrying.',
          );
        } else {
          setTimedOutAwaitingStatus(false);
          setSubmissionNotice(null);
          setStatusNotice(
            `Workflow status recovered from backend: analysis completed with status "${latest.status}".`,
          );
        }
      } else if (reason === 'conflict') {
        setTimedOutAwaitingStatus(latest.status === 'running');
        setStatusNotice(
          `Synced current backend status: "${latest.status}". Repeated analysis starts are blocked once a workflow leaves "submitted".`,
        );
      } else {
        setTimedOutAwaitingStatus(latest.status === 'running');
        setStatusNotice(`Latest workflow status fetched: "${latest.status}".`);
      }
    } catch (statusError) {
      setErrorState(formatBackendError(statusError));
      if (reason === 'timeout') {
        setTimedOutAwaitingStatus(true);
      }
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleStartAnalysis = async () => {
    if (
      !savedWorkflowId ||
      isAnalyzing ||
      isCheckingStatus ||
      timedOutAwaitingStatus ||
      activeWorkflow?.status !== 'submitted'
    ) {
      return;
    }

    setErrorState(null);
    setStatusNotice(null);
    setAnalysisElapsedSeconds(0);
    setIsAnalyzing(true);

    try {
      const analyzed = await backendWorkflowService.analyzeWorkflow(
        savedWorkflowId,
        savedCorrelationId ? { correlationId: savedCorrelationId } : undefined,
      );

      setActiveWorkflow(analyzed);
      setTimedOutAwaitingStatus(false);
      setSubmissionNotice(null);
      setStatusNotice(
        analyzed.status === 'failed'
          ? 'Analysis run returned status "failed". Review the reason and audit details below.'
          : `Workflow analysis finished with status "${analyzed.status}".`,
      );
      onWorkflowChanged?.();
    } catch (error) {
      const formatted = formatBackendError(error);
      setErrorState(formatted);

      if (formatted.kind === 'timeout') {
        setTimedOutAwaitingStatus(true);
        setIsAnalyzing(false);
        await fetchLatestWorkflowStatus(savedWorkflowId, 'timeout');
        return;
      }

      if (formatted.kind === 'conflict') {
        await fetchLatestWorkflowStatus(savedWorkflowId, 'conflict');
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const canStartAnalysis = Boolean(
    savedWorkflowId &&
      activeWorkflow?.status === 'submitted' &&
      !isAnalyzing &&
      !isCheckingStatus &&
      !timedOutAwaitingStatus,
  );

  const canCheckStatus = Boolean(
    savedWorkflowId && !isAnalyzing && !isCheckingStatus,
  );

  const agentResultsList: BackendAgentResult[] = activeWorkflow
    ? (Object.values(activeWorkflow.results).filter(
        Boolean,
      ) as BackendAgentResult[])
    : [];

  const statusMeta = activeWorkflow
    ? WORKFLOW_STATUS_META[activeWorkflow.status]
    : null;

  return (
    <Card className="border-indigo-200/80">
      <CardHeader
        title="Backend Document Submission & Workflow Analysis"
        subtitle="Connected to FastAPI backend (/api/v1/documents and /workflows/{id}/analyze). Submits structured JSON and optional document reference — not binary file uploads."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo" dot>
              Live API · Port 8001
            </Badge>
            <Badge variant="neutral">Mock Agents · No Auth</Badge>
          </div>
        }
      />

      <div className="space-y-5 p-5">
        {/* Preset Helpers */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <FileJson className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>
              Structured JSON contract · Financial amounts sent as decimal strings
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={isSubmitting || isAnalyzing}
              onClick={() => applySample('invoice')}
            >
              Fill Sample Invoice
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isSubmitting || isAnalyzing}
              onClick={() => applySample('high-risk')}
            >
              Fill High-Risk Sample
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isSubmitting || isAnalyzing}
              onClick={() => applySample('expense')}
            >
              Fill Sample Expense
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isSubmitting || isAnalyzing}
              onClick={handleReset}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Reset
            </Button>
          </div>
        </div>

        {/* Submission Form */}
        <form onSubmit={handleSubmitDocument} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Document Kind */}
            <div>
              <label
                htmlFor="backend-doc-kind"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Document Kind <span className="text-rose-500">*</span>
              </label>
              <select
                id="backend-doc-kind"
                value={form.kind}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) =>
                  updateField('kind', e.target.value as BackendDocumentKind)
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              >
                <option value="invoice">Invoice (invoice)</option>
                <option value="expense">Expense (expense)</option>
              </select>
            </div>

            {/* Invoice Number */}
            <div>
              <label
                htmlFor="backend-invoice-number"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Invoice Number{' '}
                {form.kind === 'invoice' ? (
                  <span className="text-slate-400">(expected for invoice)</span>
                ) : null}
              </label>
              <input
                id="backend-invoice-number"
                type="text"
                maxLength={100}
                value={form.invoiceNumber}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('invoiceNumber', e.target.value)}
                placeholder="e.g. INV-2026-1001"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* Vendor ID */}
            <div>
              <label
                htmlFor="backend-vendor-id"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Vendor ID{' '}
                {form.kind === 'invoice' ? (
                  <span className="text-slate-400">(expected for invoice)</span>
                ) : null}
              </label>
              <input
                id="backend-vendor-id"
                type="text"
                maxLength={100}
                value={form.vendorId}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('vendorId', e.target.value)}
                placeholder="e.g. VEND-APEX-001"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* Employee ID */}
            <div>
              <label
                htmlFor="backend-employee-id"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Employee ID{' '}
                {form.kind === 'expense' ? (
                  <span className="text-slate-400">(expected for expense)</span>
                ) : (
                  <span className="text-slate-400">(optional)</span>
                )}
              </label>
              <input
                id="backend-employee-id"
                type="text"
                maxLength={100}
                value={form.employeeId}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('employeeId', e.target.value)}
                placeholder="e.g. EMP-104"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* Amount (Decimal String) */}
            <div>
              <label
                htmlFor="backend-amount"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Amount (Decimal String){' '}
                <span className="text-slate-400">(gt 0, max 2 decimals)</span>
              </label>
              <input
                id="backend-amount"
                type="text"
                inputMode="decimal"
                value={form.amount}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('amount', e.target.value)}
                placeholder="e.g. 12500.00"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* Currency */}
            <div>
              <label
                htmlFor="backend-currency"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Currency <span className="text-slate-400">(3-letter ISO)</span>
              </label>
              <input
                id="backend-currency"
                type="text"
                maxLength={10}
                value={form.currency}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('currency', e.target.value)}
                placeholder="INR"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* PO Amount */}
            <div>
              <label
                htmlFor="backend-po-amount"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                PO Amount{' '}
                <span className="text-slate-400">(optional decimal string)</span>
              </label>
              <input
                id="backend-po-amount"
                type="text"
                inputMode="decimal"
                value={form.poAmount}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('poAmount', e.target.value)}
                placeholder="e.g. 12500.00"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* PO Currency */}
            <div>
              <label
                htmlFor="backend-po-currency"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                PO Currency <span className="text-slate-400">(optional ISO)</span>
              </label>
              <input
                id="backend-po-currency"
                type="text"
                maxLength={10}
                value={form.poCurrency}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('poCurrency', e.target.value)}
                placeholder="INR"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* Document Reference */}
            <div className="sm:col-span-2">
              <label
                htmlFor="backend-document-ref"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Document Reference{' '}
                <span className="text-slate-400">
                  (optional opaque ref string, not a file upload)
                </span>
              </label>
              <input
                id="backend-document-ref"
                type="text"
                maxLength={500}
                value={form.documentRef}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('documentRef', e.target.value)}
                placeholder="e.g. ref://invoices/2026/INV-1001.json"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            {/* Vendor Risk */}
            <div>
              <label
                htmlFor="backend-vendor-risk"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Vendor Risk Profile
              </label>
              <select
                id="backend-vendor-risk"
                value={form.vendorRisk}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) =>
                  updateField('vendorRisk', e.target.value as BackendVendorRisk)
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              >
                <option value="unknown">unknown</option>
                <option value="low">low</option>
                <option value="high">high</option>
              </select>
            </div>

            {/* Optional Correlation ID */}
            <div>
              <label
                htmlFor="backend-correlation-id"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                X-Correlation-ID{' '}
                <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="backend-correlation-id"
                type="text"
                maxLength={100}
                value={form.correlationId}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) => updateField('correlationId', e.target.value)}
                placeholder="Auto-generated if blank"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={form.paymentDetailsChanged}
                disabled={isSubmitting || isAnalyzing}
                onChange={(e) =>
                  updateField('paymentDetailsChanged', e.target.checked)
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                Vendor bank/payment details changed (triggers fraud review check)
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting || isAnalyzing || isCheckingStatus}
                icon={
                  isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )
                }
              >
                {isSubmitting ? 'Submitting Document...' : 'Submit Document'}
              </Button>
            </div>
          </div>
        </form>

        {/* Error Alert */}
        {errorState ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{errorState.title}</p>
                  {errorState.statusCode ? (
                    <Badge variant="danger">HTTP {errorState.statusCode}</Badge>
                  ) : null}
                  {errorState.correlationId ? (
                    <span className="font-mono text-[11px] text-rose-700">
                      Correlation ID: {errorState.correlationId}
                    </span>
                  ) : null}
                </div>
                <p className="text-rose-800">{errorState.message}</p>

                {errorState.validationDetails.length > 0 ? (
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-rose-800">
                    {errorState.validationDetails.map((item, idx) => {
                      const path = Array.isArray(item.loc)
                        ? item.loc.join('.')
                        : 'field';
                      return (
                        <li key={`${path}-${idx}`}>
                          <span className="font-mono font-medium">{path}</span>:{' '}
                          {item.msg ?? 'Invalid value'}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorState(null)}
              aria-label="Dismiss error banner"
              className="cursor-pointer rounded p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Submission Success Banner (Submitted, Not Yet Analyzed) */}
        {submissionNotice ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-blue-900"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-600"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold">
                  Document submitted to backend — not yet analyzed
                </p>
                <p className="text-blue-800">{submissionNotice}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubmissionNotice(null)}
              aria-label="Dismiss submission notice"
              className="cursor-pointer rounded p-1 text-blue-500 hover:bg-blue-100 hover:text-blue-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Status Update Notice */}
        {statusNotice ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-800"
          >
            <div className="flex items-start gap-2.5">
              <Clock
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-600"
                aria-hidden="true"
              />
              <p>{statusNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss status notice"
              className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Active Workflow Control & Analysis Result Panel */}
        {savedWorkflowId && activeWorkflow && statusMeta ? (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            {/* Workflow Identifiers & Action Bar */}
            <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Active Backend Workflow
                  </span>
                  <Badge variant={statusMeta.variant} dot>
                    {statusMeta.label}
                  </Badge>
                  <Badge variant="neutral">
                    Payment Authorized: false
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                  <span>
                    Workflow ID:{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900 ring-1 ring-slate-200">
                      {savedWorkflowId}
                    </code>
                  </span>
                  <span>
                    Correlation ID:{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900 ring-1 ring-slate-200">
                      {savedCorrelationId ?? activeWorkflow.correlation_id}
                    </code>
                  </span>
                  <span>
                    Updated: {formatBackendTimestamp(activeWorkflow.updated_at)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!canCheckStatus}
                  onClick={() =>
                    fetchLatestWorkflowStatus(savedWorkflowId, 'manual')
                  }
                  icon={
                    isCheckingStatus ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {isCheckingStatus
                    ? 'Fetching Status...'
                    : 'Refresh Workflow Status'}
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={!canStartAnalysis}
                  onClick={handleStartAnalysis}
                  icon={
                    isAnalyzing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {isAnalyzing
                    ? `Analyzing (${analysisElapsedSeconds}s / max ${WORKFLOW_ANALYSIS_TIMEOUT_MS / 1000}s)...`
                    : 'Start Analysis'}
                </Button>
              </div>
            </div>

            {/* Long-running Analysis Progress Notice */}
            {isAnalyzing ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-blue-600" />
                <div>
                  <p className="font-semibold">
                    Workflow analysis in progress ({analysisElapsedSeconds}s
                    elapsed)
                  </p>
                  <p className="mt-0.5 text-blue-800">
                    Waiting for bounded backend analysis (Document,
                    Reconciliation, Fraud, and Policy checks). This request may
                    take up to 75 seconds.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Timeout Gate Notice */}
            {timedOutAwaitingStatus ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    Status Verification Required Before Re-running Analysis
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    Click &ldquo;Refresh Workflow Status&rdquo; to confirm the
                    workflow is still in &ldquo;submitted&rdquo; state before
                    attempting another analysis run.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Status Summary & Payment Guardrail */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Workflow Status Summary
                </p>
                <p className="mt-1 text-xs font-medium text-slate-900">
                  {statusMeta.summary}
                </p>
                {activeWorkflow.reason ? (
                  <p className="mt-2 rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                    <span className="font-medium text-slate-900">
                      Backend reason:
                    </span>{' '}
                    {activeWorkflow.reason}
                  </p>
                ) : null}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Payment &amp; Submitted Values
                </p>
                <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-800">
                  <ShieldCheck className="h-4 w-4 text-slate-600" />
                  <span>
                    Payment Not Authorized (
                    <code className="font-mono">payment_authorized: false</code>
                    )
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Workflow analysis and future approval decisions never
                  authorize or execute payment.
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 tabular-nums">
                  <span>Kind: {activeWorkflow.document.kind}</span>
                  <span>
                    Amount:{' '}
                    {activeWorkflow.document.amount
                      ? `${activeWorkflow.document.amount} ${activeWorkflow.document.currency ?? ''}`
                      : 'Not provided'}
                  </span>
                  {activeWorkflow.document.po_amount ? (
                    <span>
                      PO: {activeWorkflow.document.po_amount}{' '}
                      {activeWorkflow.document.po_currency ?? ''}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Findings List */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-slate-600" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Backend Findings ({activeWorkflow.findings.length})
                  </h3>
                </div>
                {activeWorkflow.status === 'submitted' ? (
                  <span className="text-[11px] text-slate-500">
                    Run Start Analysis to populate findings
                  </span>
                ) : null}
              </div>

              {activeWorkflow.findings.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {activeWorkflow.status === 'submitted'
                    ? 'Document has not been analyzed yet.'
                    : 'No findings were reported for this workflow run.'}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activeWorkflow.findings.map((finding, index) => (
                    <li
                      key={`${finding.code}-${finding.source}-${index}`}
                      className="flex flex-col gap-1.5 py-2.5 first:pt-1 last:pb-1 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={FINDING_SEVERITY_VARIANT[finding.severity]}
                          >
                            {finding.severity.toUpperCase()}
                          </Badge>
                          <code className="font-mono text-[11px] font-semibold text-slate-800">
                            {finding.code}
                          </code>
                          <span className="text-[11px] text-slate-500">
                            source: {finding.source}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">
                          {finding.message}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Agent Recommendations Summary */}
            {agentResultsList.length > 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2.5 text-xs font-semibold text-slate-900">
                  Agent Check Results ({agentResultsList.length})
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {agentResultsList.map((result) => (
                    <div
                      key={result.agent}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold capitalize text-slate-900">
                          {result.agent} Agent
                        </span>
                        <Badge variant="neutral">mode: {result.mode}</Badge>
                      </div>
                      <p className="mt-1 text-slate-600">
                        {result.recommendation || 'No recommendation text'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Workflow Audit Log Entries */}
            {activeWorkflow.audit.length > 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="mb-2 text-xs font-semibold text-slate-900">
                  Backend Workflow Audit Log ({activeWorkflow.audit.length})
                </h3>
                <div className="divide-y divide-slate-100 text-xs">
                  {activeWorkflow.audit.map((entry) => (
                    <div
                      key={entry.sequence}
                      className="flex flex-wrap items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          #{entry.sequence}
                        </span>
                        <span className="font-mono font-medium text-slate-800">
                          {entry.event}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {formatBackendTimestamp(entry.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
