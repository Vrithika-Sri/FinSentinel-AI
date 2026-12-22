import { ShieldCheck, UserCog } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ApprovalAnalytics } from '../components/approvals/ApprovalAnalytics';
import { ApprovalDashboard } from '../components/approvals/ApprovalDashboard';
import {
  ApprovalDetailModal,
  type IntegratedApprovalContext,
} from '../components/approvals/ApprovalDetailModal';
import { ApprovalHistoryTable } from '../components/approvals/ApprovalHistoryTable';
import {
  ApprovalQueueTable,
  type ApprovalFilterValues,
  type ApprovalQueueTab,
  type ApprovalSortField,
} from '../components/approvals/ApprovalQueueTable';
import { BackendApprovalQueueSection } from '../components/approvals/BackendApprovalQueueSection';
import { BackendWorkflowHistorySection } from '../components/invoices/BackendWorkflowHistorySection';
import { InvoiceDetailModal } from '../components/invoices/InvoiceDetailModal';
import type { AppOutletContext } from '../components/layout/AppLayout';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAudit } from '../context/useAudit';
import {
  APPROVAL_ROUTING_CONFIG,
  DEMO_APPROVER_PERSONAS,
  MOCK_APPROVALS,
  MONTHLY_APPROVAL_TRENDS,
} from '../data/mockApprovalsData';
import { MOCK_EXCEPTIONS } from '../data/mockExceptionsData';
import { MOCK_MANAGED_INVOICES } from '../data/mockInvoicesData';
import {
  INVOICE_RISK_INPUTS,
  MOCK_DUPLICATE_DETECTIONS,
  MOCK_FRAUD_ALERTS,
  MOCK_GSTIN_VALIDATIONS,
  MOCK_TRANSACTION_ANOMALIES,
  MOCK_VENDOR_RISK_PROFILES,
} from '../data/mockRiskData';
import {
  evaluateInvoiceRisk,
  financeService,
  isApprovalOverdue,
  processApprovalDecision,
  type ApprovalActionType,
} from '../services/financeService';
import type {
  ApprovalRecord,
  ApproverRole,
  DuplicateDetectionRecord,
  ExceptionRecord,
  FraudAlertRecord,
  GstinValidationRecord,
  InvoiceRiskAssessment,
  ManagedInvoice,
  MonthlyApprovalTrendPoint,
  TransactionAnomalyRecord,
  VendorRiskProfile,
} from '../types/finance';

const INITIAL_FILTERS: ApprovalFilterValues = {
  query: '',
  status: 'All',
  level: 'All',
  riskTier: 'All',
  sortBy: 'dueDate',
  sortDirection: 'asc',
};

export function ApprovalsPage() {
  const { globalSearchQuery, setGlobalSearchQuery } =
    useOutletContext<AppOutletContext>();
  const { recordAuditEvent } = useAudit();

  const [activeRole, setActiveRole] =
    useState<ApproverRole>('Finance Controller');
  const [approvals, setApprovals] = useState<ApprovalRecord[]>(MOCK_APPROVALS);
  const [trends, setTrends] = useState<MonthlyApprovalTrendPoint[]>(
    MONTHLY_APPROVAL_TRENDS,
  );
  const [invoices, setInvoices] = useState<ManagedInvoice[]>(
    MOCK_MANAGED_INVOICES,
  );
  const [exceptions, setExceptions] =
    useState<ExceptionRecord[]>(MOCK_EXCEPTIONS);
  const [assessments, setAssessments] = useState<InvoiceRiskAssessment[]>(() =>
    INVOICE_RISK_INPUTS.map(evaluateInvoiceRisk),
  );
  const [duplicates, setDuplicates] = useState<DuplicateDetectionRecord[]>(
    MOCK_DUPLICATE_DETECTIONS,
  );
  const [vendors, setVendors] = useState<VendorRiskProfile[]>(
    MOCK_VENDOR_RISK_PROFILES,
  );
  const [gstinRecords, setGstinRecords] = useState<GstinValidationRecord[]>(
    MOCK_GSTIN_VALIDATIONS,
  );
  const [anomalies, setAnomalies] = useState<TransactionAnomalyRecord[]>(
    MOCK_TRANSACTION_ANOMALIES,
  );
  const [fraudAlerts, setFraudAlerts] =
    useState<FraudAlertRecord[]>(MOCK_FRAUD_ALERTS);

  const [activeTab, setActiveTab] = useState<ApprovalQueueTab>('all');
  const [filters, setFilters] = useState<ApprovalFilterValues>(INITIAL_FILTERS);
  const [selectedApprovalId, setSelectedApprovalId] = useState<string | null>(
    null,
  );
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);
  const [backendHistoryRefreshNonce, setBackendHistoryRefreshNonce] =
    useState(0);

  const handleBackendDecisionOrConflict = useCallback(() => {
    setBackendHistoryRefreshNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      financeService.getApprovals(),
      financeService.getMonthlyApprovalTrends(),
      financeService.getManagedInvoices(),
      financeService.getExceptions(),
      financeService.getInvoiceRiskAssessments(),
      financeService.getDuplicateDetections(),
      financeService.getVendorRiskProfiles(),
      financeService.getGstinValidations(),
      financeService.getTransactionAnomalies(),
      financeService.getFraudAlerts(),
    ]).then(
      ([
        loadedApprovals,
        loadedTrends,
        loadedInvoices,
        loadedExceptions,
        loadedAssessments,
        loadedDuplicates,
        loadedVendors,
        loadedGstin,
        loadedAnomalies,
        loadedAlerts,
      ]) => {
        if (!active) {
          return;
        }
        setApprovals(loadedApprovals);
        setTrends(loadedTrends);
        setInvoices(loadedInvoices);
        setExceptions(loadedExceptions);
        setAssessments(loadedAssessments);
        setDuplicates(loadedDuplicates);
        setVendors(loadedVendors);
        setGstinRecords(loadedGstin);
        setAnomalies(loadedAnomalies);
        setFraudAlerts(loadedAlerts);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // Cross-module lookup maps
  const invoiceById = useMemo(() => {
    const map = new Map<string, ManagedInvoice>();
    invoices.forEach((inv) => map.set(inv.id, inv));
    return map;
  }, [invoices]);

  const exceptionsByInvoiceId = useMemo(() => {
    const map = new Map<string, ExceptionRecord[]>();
    exceptions.forEach((exc) => {
      const list = map.get(exc.invoiceId) ?? [];
      list.push(exc);
      map.set(exc.invoiceId, list);
    });
    return map;
  }, [exceptions]);

  const riskByInvoiceId = useMemo(() => {
    const map = new Map<string, InvoiceRiskAssessment>();
    assessments.forEach((item) => map.set(item.invoiceId, item));
    return map;
  }, [assessments]);

  const vendorByName = useMemo(() => {
    const map = new Map<string, VendorRiskProfile>();
    vendors.forEach((v) => map.set(v.vendorName, v));
    return map;
  }, [vendors]);

  const gstinByInvoiceId = useMemo(() => {
    const map = new Map<string, GstinValidationRecord>();
    gstinRecords.forEach((rec) => map.set(rec.associatedInvoiceId, rec));
    return map;
  }, [gstinRecords]);

  // Queue tab counts
  const tabCounts = useMemo<Record<ApprovalQueueTab, number>>(() => {
    let pending = 0;
    let mine = 0;
    let approved = 0;
    let rejected = 0;
    let overdue = 0;
    let highRisk = 0;

    approvals.forEach((record) => {
      const isTerminal =
        record.status === 'Approved' || record.status === 'Rejected';
      if (!isTerminal) {
        pending += 1;
        if (record.currentApproverRole === activeRole) {
          mine += 1;
        }
      }
      if (record.status === 'Approved') {
        approved += 1;
      }
      if (record.status === 'Rejected') {
        rejected += 1;
      }
      if (isApprovalOverdue(record)) {
        overdue += 1;
      }
      const risk = riskByInvoiceId.get(record.invoiceId);
      if (risk && (risk.tier === 'High' || risk.tier === 'Critical')) {
        highRisk += 1;
      }
    });

    return {
      all: approvals.length,
      pending,
      mine,
      approved,
      rejected,
      overdue,
      'high-risk': highRisk,
    };
  }, [approvals, activeRole, riskByInvoiceId]);

  // Filtered and sorted records for the active tab
  const filteredApprovals = useMemo(() => {
    const localQuery = filters.query.trim().toLowerCase();
    const globalQuery = globalSearchQuery.trim().toLowerCase();

    const filtered = approvals.filter((record) => {
      const isTerminal =
        record.status === 'Approved' || record.status === 'Rejected';
      const risk = riskByInvoiceId.get(record.invoiceId);

      // Tab filter
      if (activeTab === 'pending' && isTerminal) {
        return false;
      }
      if (
        activeTab === 'mine' &&
        (isTerminal || record.currentApproverRole !== activeRole)
      ) {
        return false;
      }
      if (activeTab === 'approved' && record.status !== 'Approved') {
        return false;
      }
      if (activeTab === 'rejected' && record.status !== 'Rejected') {
        return false;
      }
      if (activeTab === 'overdue' && !isApprovalOverdue(record)) {
        return false;
      }
      if (
        activeTab === 'high-risk' &&
        (!risk || (risk.tier !== 'High' && risk.tier !== 'Critical'))
      ) {
        return false;
      }

      // Search filters
      if (
        localQuery &&
        !record.id.toLowerCase().includes(localQuery) &&
        !record.invoiceId.toLowerCase().includes(localQuery) &&
        !record.vendorName.toLowerCase().includes(localQuery)
      ) {
        return false;
      }
      if (
        globalQuery &&
        !record.id.toLowerCase().includes(globalQuery) &&
        !record.invoiceId.toLowerCase().includes(globalQuery) &&
        !record.vendorName.toLowerCase().includes(globalQuery)
      ) {
        return false;
      }

      // Dropdown filters
      if (filters.status !== 'All' && record.status !== filters.status) {
        return false;
      }
      if (filters.level !== 'All' && record.currentLevel !== filters.level) {
        return false;
      }
      if (filters.riskTier !== 'All') {
        if (!risk || risk.tier !== filters.riskTier) {
          return false;
        }
      }

      return true;
    });

    const dir = filters.sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (filters.sortBy === 'invoiceAmount') {
        return (a.invoiceAmount - b.invoiceAmount) * dir;
      }
      if (filters.sortBy === 'submittedDate') {
        return a.submittedDate.localeCompare(b.submittedDate) * dir;
      }
      return a.dueDate.localeCompare(b.dueDate) * dir;
    });
  }, [
    approvals,
    activeTab,
    activeRole,
    filters,
    globalSearchQuery,
    riskByInvoiceId,
  ]);

  const selectedApproval = useMemo(
    () => approvals.find((item) => item.id === selectedApprovalId) ?? null,
    [approvals, selectedApprovalId],
  );

  const selectedContext = useMemo<IntegratedApprovalContext | null>(() => {
    if (!selectedApproval) {
      return null;
    }
    const invId = selectedApproval.invoiceId;
    return {
      invoice: invoiceById.get(invId) ?? null,
      exceptions: exceptionsByInvoiceId.get(invId) ?? [],
      riskAssessment: riskByInvoiceId.get(invId) ?? null,
      duplicates: duplicates.filter(
        (d) => d.duplicateInvoiceId === invId || d.originalInvoiceId === invId,
      ),
      vendorProfile: vendorByName.get(selectedApproval.vendorName) ?? null,
      gstinRecord: gstinByInvoiceId.get(invId) ?? null,
      anomalies: anomalies.filter((a) => a.invoiceId === invId),
      fraudAlerts: fraudAlerts.filter(
        (fa) => fa.invoiceId === invId || fa.relatedInvoiceIds.includes(invId),
      ),
    };
  }, [
    selectedApproval,
    invoiceById,
    exceptionsByInvoiceId,
    riskByInvoiceId,
    duplicates,
    vendorByName,
    gstinByInvoiceId,
    anomalies,
    fraudAlerts,
  ]);

  // Build or resolve ManagedInvoice for Phase 2 InvoiceDetailModal preview
  const previewInvoice = useMemo<ManagedInvoice | null>(() => {
    if (!previewInvoiceId) {
      return null;
    }
    const existing = invoiceById.get(previewInvoiceId);
    if (existing) {
      return existing;
    }

    const linkedApproval = approvals.find(
      (a) => a.invoiceId === previewInvoiceId,
    );
    if (!linkedApproval) {
      return null;
    }

    const linkedExcs = exceptionsByInvoiceId.get(previewInvoiceId) ?? [];
    const primaryExc = linkedExcs[0];
    const linkedRisk = riskByInvoiceId.get(previewInvoiceId);
    const linkedVendor = vendorByName.get(linkedApproval.vendorName);

    const tax =
      primaryExc?.financialComparison.taxAmount ??
      Math.round(linkedApproval.invoiceAmount * 0.1525);
    const subtotal = linkedApproval.invoiceAmount - tax;

    return {
      id: linkedApproval.invoiceId,
      vendor: linkedApproval.vendorName,
      vendorCategory: linkedApproval.department,
      gstin:
        primaryExc?.supportingDocuments.vendorGstin ??
        linkedVendor?.gstin ??
        '27AAACS7731C1Z4',
      invoiceDate:
        primaryExc?.supportingDocuments.invoiceDate ??
        linkedApproval.submittedDate,
      dueDate: linkedApproval.dueDate,
      poNumber:
        primaryExc?.supportingDocuments.poRef.split(' ')[0] ?? 'PO-90822',
      subtotalAmount: subtotal,
      taxAmount: tax,
      totalAmount: linkedApproval.invoiceAmount,
      currency: 'INR',
      riskScore: linkedRisk?.score ?? 12,
      riskLevel:
        linkedRisk?.tier === 'Critical' || linkedRisk?.tier === 'High'
          ? 'High'
          : linkedRisk?.tier === 'Medium'
            ? 'Medium'
            : 'Low',
      processingStatus:
        linkedApproval.status === 'Approved'
          ? 'Processed'
          : linkedApproval.status === 'Rejected'
            ? 'Failed'
            : 'Pending',
      uploadStatus: 'Sample Record',
      lastUpdated:
        linkedApproval.history[linkedApproval.history.length - 1]?.timestamp ??
        `${linkedApproval.submittedDate}T09:00:00+05:30`,
      processingNotes: linkedApproval.routingReason,
      extractedFields: [
        {
          label: 'Vendor Legal Name',
          value: linkedApproval.vendorName,
          confidence: 'Sample Data',
        },
        {
          label: 'Department',
          value: linkedApproval.department,
          confidence: 'Sample Data',
        },
        {
          label: 'Workflow Reference',
          value: linkedApproval.id,
          confidence: 'Workflow Sync',
        },
      ],
    };
  }, [
    previewInvoiceId,
    invoiceById,
    approvals,
    exceptionsByInvoiceId,
    riskByInvoiceId,
    vendorByName,
  ]);

  const handleFilterChange = <K extends keyof ApprovalFilterValues>(
    key: K,
    value: ApprovalFilterValues[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleSortColumn = (field: ApprovalSortField) => {
    setFilters((prev) => {
      if (prev.sortBy === field) {
        return {
          ...prev,
          sortDirection: prev.sortDirection === 'desc' ? 'asc' : 'desc',
        };
      }
      return {
        ...prev,
        sortBy: field,
        sortDirection: 'asc',
      };
    });
  };

  const handleClearFilters = () => {
    setActiveTab('all');
    setFilters(INITIAL_FILTERS);
    if (globalSearchQuery) {
      setGlobalSearchQuery('');
    }
  };

  const handleExecuteAction = (
    approvalId: string,
    actionType: ApprovalActionType,
    comment: string,
    hasUnresolvedCriticalException: boolean,
    seniorOverrideConfirmed: boolean,
  ): { ok: boolean; message: string } => {
    const target = approvals.find((item) => item.id === approvalId);
    if (!target) {
      return { ok: false, message: 'Approval record not found.' };
    }

    const result = processApprovalDecision(target, {
      actionType,
      activeRole,
      comment,
      hasUnresolvedCriticalException,
      seniorOverrideConfirmed,
    });

    if (!result.ok) {
      return { ok: false, message: result.error };
    }

    const updated = result.updatedRecord;
    setApprovals((prev) =>
      prev.map((item) => (item.id === approvalId ? updated : item)),
    );

    const persona = DEMO_APPROVER_PERSONAS[activeRole];
    const isCfoOverride =
      actionType === 'Approve' &&
      hasUnresolvedCriticalException &&
      activeRole === 'CFO / Senior Finance Approver' &&
      seniorOverrideConfirmed;

    const mappedAuditAction =
      actionType === 'Approve'
        ? 'Approved'
        : actionType === 'Reject'
          ? 'Rejected'
          : actionType === 'Escalate'
            ? 'Escalated'
            : 'Updated';

    const linkedRisk = riskByInvoiceId.get(updated.invoiceId);
    const auditSeverity = isCfoOverride
      ? 'Critical'
      : actionType === 'Reject' || actionType === 'Escalate'
        ? 'High'
        : linkedRisk?.tier === 'Critical'
          ? 'Critical'
          : linkedRisk?.tier === 'High'
            ? 'High'
            : 'Medium';

    recordAuditEvent({
      eventType: isCfoOverride
        ? 'APPROVAL_CFO_OVERRIDE'
        : actionType === 'Approve' && updated.status === 'Approved'
          ? 'APPROVAL_COMPLETED'
          : `APPROVAL_${actionType.toUpperCase().replace(/\s+/g, '_')}`,
      module: 'Approval Workflow',
      action: mappedAuditAction,
      description: `${persona.name} (${activeRole}) executed "${actionType}" on ${updated.id} (${updated.invoiceId}).`,
      actorId:
        activeRole === 'Department Manager'
          ? 'USR-MGR-003'
          : activeRole === 'Finance Controller'
            ? 'USR-FIN-002'
            : 'USR-CFO-001',
      actorName: persona.name,
      actorRole: activeRole,
      actorType: 'User',
      entityType: 'Approval',
      entityId: updated.id,
      invoiceId: updated.invoiceId,
      approvalId: updated.id,
      exceptionId: updated.linkedExceptionIds[0],
      fraudAlertId: updated.linkedFraudAlertIds[0],
      previousValue: {
        workflowStatus: target.status,
        level: target.currentLevel,
      },
      newValue: {
        workflowStatus: updated.status,
        level: updated.currentLevel,
        seniorOverride: isCfoOverride,
      },
      severity: auditSeverity,
      status: 'Success',
      source: 'Phase 5 · Approval Detail Review',
      reason: comment.trim() || result.message,
      metadata: {
        amountINR: updated.invoiceAmount,
        cfoOverrideUsed: isCfoOverride,
      },
    });

    // Sync Phase 2 linked invoice status when approval completes or rejects
    if (updated.status === 'Approved' || updated.status === 'Rejected') {
      const nextInvoiceStatus =
        updated.status === 'Approved' ? 'Processed' : 'Failed';
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === updated.invoiceId
            ? {
                ...inv,
                processingStatus: nextInvoiceStatus,
                lastUpdated: new Date().toISOString(),
                processingNotes: `Updated via Approval Workflow (${updated.id}): ${updated.status}.`,
              }
            : inv,
        ),
      );
    }

    return { ok: true, message: result.message };
  };

  const activePersona = DEMO_APPROVER_PERSONAS[activeRole];

  return (
    <div className="space-y-6">
      {/* Page Header + Demo Role Simulator */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
            Multi-Level Authorization · Simulated Workflow
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Enterprise Approval Workflow
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review vendor invoices alongside Phase 3 exceptions and Phase 4
            fraud-risk checks across 3-tier approval routing.
          </p>
        </div>

        {/* Demo Role Simulator */}
        <Card className="p-3 sm:px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-600/15">
                <UserCog className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-900">
                    Demo Role Simulator
                  </span>
                  <Badge variant="indigo">{activePersona.badge}</Badge>
                </div>
                <p className="text-[11px] text-slate-500">
                  {activePersona.name} · Prototype switcher only (not real auth)
                </p>
              </div>
            </div>

            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as ApproverRole)}
              aria-label="Select simulated approver role"
              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="Department Manager">
                Level 1: Department Manager (Aarav Sharma)
              </option>
              <option value="Finance Controller">
                Level 2: Finance Controller (Vrithika Sri)
              </option>
              <option value="CFO / Senior Finance Approver">
                Level 3: CFO / Senior Finance Approver (Vikramaditya Menon)
              </option>
            </select>
          </div>
        </Card>
      </div>

      {/* Live FastAPI Backend Approval Queue (Phase 7 Task 4) */}
      <section aria-label="Live Backend Approval Queue">
        <BackendApprovalQueueSection
          defaultReviewerName={activePersona.name}
          onDecisionOrConflict={handleBackendDecisionOrConflict}
        />
      </section>

      {/* Synced Live FastAPI Workflow History */}
      <section aria-label="Backend Workflow History">
        <BackendWorkflowHistorySection
          externalRefreshNonce={backendHistoryRefreshNonce}
        />
      </section>

      {/* Existing Phase 5 Simulated Multi-Tier Approval Section */}
      <div className="flex items-center gap-3 pt-2">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Phase 5 · Simulated Multi-Tier Approval Workflow (Mock Data)
        </span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      {/* Routing Policy Summary Strip */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            <span>Configured Approval Routing Rules (Simulated Policy)</span>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {APPROVAL_ROUTING_CONFIG.rules.map((rule) => (
              <span
                key={rule.id}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700"
                title={rule.description}
              >
                {rule.id === 'RULE-TIER-1' && '≤ ₹50K: Dept Mgr'}
                {rule.id === 'RULE-TIER-2' &&
                  '₹50K–₹5L: Dept Mgr → Controller'}
                {rule.id === 'RULE-TIER-3' &&
                  '> ₹5L: Dept Mgr → Controller → CFO'}
              </span>
            ))}
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-800">
              Critical Risk → Escalates to CFO
            </span>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              Unresolved Critical Exception → Blocks Final Approval
            </span>
          </div>
        </div>
      </Card>

      {/* 6 Dynamic KPI Cards */}
      <ApprovalDashboard
        approvals={approvals}
        activeRole={activeRole}
        riskByInvoiceId={riskByInvoiceId}
      />

      {/* 4 Approval Analytics Visualizations */}
      <ApprovalAnalytics approvals={approvals} trends={trends} />

      {/* Approval Queues Table */}
      <ApprovalQueueTable
        approvals={filteredApprovals}
        allApprovalsCount={approvals.length}
        activeTab={activeTab}
        activeRole={activeRole}
        tabCounts={tabCounts}
        filters={filters}
        globalSearchQuery={globalSearchQuery}
        riskByInvoiceId={riskByInvoiceId}
        exceptionsByInvoiceId={exceptionsByInvoiceId}
        onTabChange={setActiveTab}
        onFilterChange={handleFilterChange}
        onToggleSortColumn={handleToggleSortColumn}
        onClearFilters={handleClearFilters}
        onInspectInvoice={(invoiceId) => setPreviewInvoiceId(invoiceId)}
        onReviewApproval={(record) => setSelectedApprovalId(record.id)}
      />

      {/* Global Approval History & Audit Trail with CSV Export */}
      <ApprovalHistoryTable approvals={approvals} />

      {/* Detailed Approval Review Modal */}
      {selectedApproval && selectedContext ? (
        <ApprovalDetailModal
          key={selectedApproval.id}
          record={selectedApproval}
          activeRole={activeRole}
          context={selectedContext}
          isPreviewOpen={previewInvoice !== null}
          onClose={() => setSelectedApprovalId(null)}
          onExecuteAction={handleExecuteAction}
          onOpenInvoicePreview={(invoiceId) => setPreviewInvoiceId(invoiceId)}
        />
      ) : null}

      {/* Reused Phase 2 Invoice Document Preview Modal */}
      <InvoiceDetailModal
        invoice={previewInvoice}
        onClose={() => setPreviewInvoiceId(null)}
      />
    </div>
  );
}
