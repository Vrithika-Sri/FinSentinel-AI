import {
  CheckCircle2,
  Clock,
  FileText,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { BackendSubmissionPanel } from '../components/invoices/BackendSubmissionPanel';
import { BackendWorkflowHistorySection } from '../components/invoices/BackendWorkflowHistorySection';
import { InvoiceDetailModal } from '../components/invoices/InvoiceDetailModal';
import {
  InvoiceTable,
  type InvoiceFilterValues,
} from '../components/invoices/InvoiceTable';
import { InvoiceUploadZone } from '../components/invoices/InvoiceUploadZone';
import type { AppOutletContext } from '../components/layout/AppLayout';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAudit } from '../context/useAudit';
import { MOCK_MANAGED_INVOICES } from '../data/mockInvoicesData';
import { financeService } from '../services/financeService';
import type { ManagedInvoice } from '../types/finance';

const INITIAL_FILTERS: InvoiceFilterValues = {
  invoiceIdQuery: '',
  vendorQuery: '',
  poQuery: '',
  status: 'All',
  riskLevel: 'All',
  date: '',
};

export function InvoicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isUploadHighlighted = searchParams.get('action') === 'upload';
  const { globalSearchQuery, setGlobalSearchQuery } =
    useOutletContext<AppOutletContext>();
  const { recordAuditEvent } = useAudit();

  const [invoices, setInvoices] = useState<ManagedInvoice[]>(
    MOCK_MANAGED_INVOICES,
  );
  const [filters, setFilters] = useState<InvoiceFilterValues>(INITIAL_FILTERS);
  const [selectedInvoice, setSelectedInvoice] = useState<ManagedInvoice | null>(
    null,
  );
  const [showUploadPanel, setShowUploadPanel] = useState(true);
  const [historyRefreshNonce, setHistoryRefreshNonce] = useState(0);

  const handleBackendWorkflowChanged = useCallback(() => {
    setHistoryRefreshNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    financeService.getManagedInvoices().then((data) => {
      if (active) {
        setInvoices(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const uploadPanelVisible = isUploadHighlighted || showUploadPanel;

  const counts = useMemo(() => {
    let processed = 0;
    let pending = 0;
    let failed = 0;

    invoices.forEach((invoice) => {
      if (invoice.processingStatus === 'Processed') {
        processed += 1;
      } else if (invoice.processingStatus === 'Pending') {
        pending += 1;
      } else if (invoice.processingStatus === 'Failed') {
        failed += 1;
      }
    });

    return {
      total: invoices.length,
      processed,
      pending,
      failed,
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const idQuery = filters.invoiceIdQuery.trim().toLowerCase();
    const vendorQuery = filters.vendorQuery.trim().toLowerCase();
    const poQuery = filters.poQuery.trim().toLowerCase();
    const globalQuery = globalSearchQuery.trim().toLowerCase();

    return invoices.filter((invoice) => {
      if (idQuery && !invoice.id.toLowerCase().includes(idQuery)) {
        return false;
      }
      if (vendorQuery && !invoice.vendor.toLowerCase().includes(vendorQuery)) {
        return false;
      }
      if (poQuery && !invoice.poNumber.toLowerCase().includes(poQuery)) {
        return false;
      }
      if (
        globalQuery &&
        !invoice.id.toLowerCase().includes(globalQuery) &&
        !invoice.vendor.toLowerCase().includes(globalQuery) &&
        !invoice.poNumber.toLowerCase().includes(globalQuery)
      ) {
        return false;
      }
      if (
        filters.status !== 'All' &&
        invoice.processingStatus !== filters.status
      ) {
        return false;
      }
      if (filters.riskLevel !== 'All' && invoice.riskLevel !== filters.riskLevel) {
        return false;
      }
      if (filters.date && invoice.invoiceDate !== filters.date) {
        return false;
      }
      return true;
    });
  }, [invoices, filters, globalSearchQuery]);

  const handleFilterChange = <K extends keyof InvoiceFilterValues>(
    key: K,
    value: InvoiceFilterValues[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    if (globalSearchQuery) {
      setGlobalSearchQuery('');
    }
  };

  const handleInvoicesUploaded = (newInvoices: ManagedInvoice[]) => {
    setInvoices((prev) => [...newInvoices, ...prev]);

    newInvoices.forEach((inv) => {
      recordAuditEvent({
        eventType: 'INVOICE_UPLOADED',
        module: 'Invoice Management',
        action: 'Created',
        description: `Uploaded invoice document ${inv.documentName ?? inv.id} into simulated AP ledger.`,
        actorId: 'USR-FIN-002',
        actorName: 'Vrithika Sri',
        actorRole: 'Finance Controller',
        actorType: 'User',
        entityType: 'Invoice',
        entityId: inv.id,
        invoiceId: inv.id,
        previousValue: 'None',
        newValue: {
          processingStatus: inv.processingStatus,
          amountINR: inv.totalAmount,
          fileName: inv.documentName ?? 'Sample',
        },
        severity: 'Low',
        status: 'Success',
        source: 'Phase 2 · Invoice Upload Simulation',
      });

      recordAuditEvent({
        eventType: 'INVOICE_QUEUED_FOR_PROCESSING',
        module: 'Invoice Management',
        action: 'System Generated',
        description: `Simulated ingestion queued ${inv.id} for OCR and matching checks.`,
        actorId: 'SYS-INGEST-01',
        actorName: 'AP Ingestion Pipeline',
        actorRole: 'System',
        actorType: 'System',
        entityType: 'Invoice',
        entityId: inv.id,
        invoiceId: inv.id,
        previousValue: { state: 'Uploaded' },
        newValue: { processingStatus: inv.processingStatus },
        severity: 'Informational',
        status: 'Pending',
        source: 'Phase 2 · Invoice Processing Queue',
      });
    });
  };

  const handleUploadValidationFailed = (reason: string) => {
    recordAuditEvent({
      eventType: 'INVOICE_UPLOAD_VALIDATION_FAILED',
      module: 'Invoice Management',
      action: 'Created',
      description: 'Rejected invalid invoice upload in client-side file check.',
      actorId: 'USR-FIN-002',
      actorName: 'Vrithika Sri',
      actorRole: 'Finance Controller',
      actorType: 'User',
      entityType: 'Invoice',
      entityId: 'UPLOAD-QUEUE',
      severity: 'Medium',
      status: 'Failed',
      source: 'Phase 2 · Upload Validation',
      reason,
    });
  };

  const handleInspectInvoice = (invoice: ManagedInvoice) => {
    setSelectedInvoice(invoice);
    recordAuditEvent({
      eventType: 'INVOICE_PREVIEW_OPENED',
      module: 'Invoice Management',
      action: 'Login / Access',
      description: `Opened invoice details and document preview for ${invoice.id} (${invoice.vendor}).`,
      actorId: 'USR-FIN-002',
      actorName: 'Vrithika Sri',
      actorRole: 'Finance Controller',
      actorType: 'User',
      entityType: 'Invoice',
      entityId: invoice.id,
      invoiceId: invoice.id,
      severity: 'Informational',
      status: 'Success',
      source: 'Phase 2 · Invoice Detail Modal',
    });
  };

  const uploadedCount = invoices.filter(
    (inv) => inv.uploadStatus === 'Uploaded',
  ).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            Accounts Payable Ledger · Phase 2
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Invoice Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage, upload and monitor vendor invoices.
          </p>
        </div>

        <Button
          variant={uploadPanelVisible ? 'secondary' : 'primary'}
          icon={<UploadCloud className="h-4 w-4" />}
          onClick={() => {
            if (isUploadHighlighted) {
              setSearchParams({}, { replace: true });
            }
            setShowUploadPanel((prev) => (isUploadHighlighted ? false : !prev));
          }}
        >
          {uploadPanelVisible ? 'Hide Upload Area' : 'Upload Invoices'}
        </Button>
      </div>

      {/* Invoice Processing Summary Strip */}
      <section aria-label="Invoice Summary Metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Invoices
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-600/10">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {counts.total}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              All tracked vendor submissions
            </p>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Processed Invoices
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-600/10">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {counts.processed}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verified & ready for settlement
            </p>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Pending Invoices
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-600/15">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {counts.pending}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Awaiting approval or verification
            </p>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Failed Invoices
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-600/10">
                <XCircle className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {counts.failed}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Rate mismatch or duplicate block
            </p>
          </Card>
        </div>
      </section>

      {/* Real FastAPI Backend Submission & Workflow Analysis (Phase 7 Task 2) */}
      <section aria-label="Backend Document Submission and Analysis">
        <BackendSubmissionPanel
          onWorkflowChanged={handleBackendWorkflowChanged}
        />
      </section>

      {/* Real FastAPI Backend Workflow History & Detailed Reports (Phase 7 Task 3) */}
      <section aria-label="Backend Workflow History">
        <BackendWorkflowHistorySection
          externalRefreshNonce={historyRefreshNonce}
        />
      </section>

      {/* Drag-and-Drop Invoice Upload (Phase 2 Local Simulation) */}
      {uploadPanelVisible ? (
        <section aria-label="Invoice Upload">
          <InvoiceUploadZone
            highlighted={isUploadHighlighted}
            nextSequenceStart={uploadedCount + 1}
            onInvoicesUploaded={handleInvoicesUploaded}
            onUploadValidationFailed={handleUploadValidationFailed}
          />
        </section>
      ) : null}

      {/* Searchable & Filterable Invoice Table */}
      <section aria-label="Invoice Table">
        <InvoiceTable
          invoices={filteredInvoices}
          totalCount={invoices.length}
          filters={filters}
          globalSearchQuery={globalSearchQuery}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onInspectInvoice={handleInspectInvoice}
        />
      </section>

      {/* Detailed Invoice Inspection Modal */}
      <InvoiceDetailModal
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
      />
    </div>
  );
}
