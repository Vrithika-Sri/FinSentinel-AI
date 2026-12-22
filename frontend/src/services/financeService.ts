import {
  APPROVAL_ROUTING_CONFIG,
  DEMO_APPROVER_PERSONAS,
  MOCK_APPROVALS,
  MONTHLY_APPROVAL_TRENDS,
} from '../data/mockApprovalsData';
import {
  MOCK_DASHBOARD_OVERVIEW,
  MOCK_NOTIFICATIONS,
} from '../data/mockDashboardData';
import {
  MOCK_EXCEPTIONS,
  MONTHLY_EXCEPTION_TRENDS,
} from '../data/mockExceptionsData';
import { MOCK_MANAGED_INVOICES } from '../data/mockInvoicesData';
import {
  INVOICE_RISK_INPUTS,
  MOCK_DUPLICATE_DETECTIONS,
  MOCK_FRAUD_ALERTS,
  MOCK_GSTIN_VALIDATIONS,
  MOCK_TRANSACTION_ANOMALIES,
  MOCK_VENDOR_RISK_PROFILES,
  MONTHLY_RISK_TRENDS,
} from '../data/mockRiskData';
import type {
  ApprovalDecision,
  ApprovalHistoryEntry,
  ApprovalLevel,
  ApprovalRecord,
  ApprovalStatus,
  ApproverRole,
  DashboardOverviewData,
  DuplicateDetectionRecord,
  ExceptionRecord,
  FraudAlertRecord,
  FraudRiskTier,
  GstinValidationRecord,
  InvoiceRecord,
  InvoiceRiskAssessment,
  InvoiceRiskInput,
  ManagedInvoice,
  MonthlyApprovalTrendPoint,
  MonthlyExceptionTrendPoint,
  MonthlyRiskTrendPoint,
  NotificationItem,
  RiskFactorContribution,
  TransactionAnomalyRecord,
  VendorRiskProfile,
} from '../types/finance';
// apiClient is imported to keep the service layer ready for FastAPI endpoints.
import { apiClient } from './apiClient';

/**
 * Deterministic rule-based GSTIN format checker (local syntax validation only;
 * does not connect to the live GST portal).
 */
const INDIAN_GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function isValidIndianGstinFormat(gstin: string): boolean {
  return INDIAN_GSTIN_REGEX.test(gstin.trim().toUpperCase());
}

export function classifyRiskTier(score: number): FraudRiskTier {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 75) {
    return 'Critical';
  }
  if (clamped >= 50) {
    return 'High';
  }
  if (clamped >= 25) {
    return 'Medium';
  }
  return 'Low';
}

/**
 * Deterministic rule-based invoice risk scoring engine (0-100).
 * This is a transparent weighted heuristic simulation, not a trained ML model.
 */
export function evaluateInvoiceRisk(
  input: InvoiceRiskInput,
): InvoiceRiskAssessment {
  const gstinSyntaxPenalty = isValidIndianGstinFormat(input.gstin) ? 0 : 15;
  const gstinPoints = Math.min(
    15,
    Math.max(input.gstinIssuePoints, gstinSyntaxPenalty),
  );

  const factors: RiskFactorContribution[] = [
    {
      id: 'duplicate_indicator',
      label: 'Duplicate Invoice Indicators',
      maxWeight: 25,
      points: Math.min(25, Math.max(0, input.duplicateMatchScore)),
      triggered: input.duplicateMatchScore > 0,
      explanation:
        input.duplicateReason ??
        'No matching invoice number, PO, or hash collision detected.',
    },
    {
      id: 'vendor_inconsistency',
      label: 'Vendor Information Inconsistencies',
      maxWeight: 20,
      points: Math.min(20, Math.max(0, input.vendorMismatchPoints)),
      triggered: input.vendorMismatchPoints > 0,
      explanation:
        input.vendorMismatchReason ??
        'Vendor master details and bank routing match verified ERP records.',
    },
    {
      id: 'gstin_inconsistency',
      label: 'GSTIN & Tax Inconsistencies',
      maxWeight: 15,
      points: gstinPoints,
      triggered: gstinPoints > 0,
      explanation:
        input.gstinReason ??
        (gstinSyntaxPenalty > 0
          ? 'GSTIN fails local 15-character format validation.'
          : 'GSTIN format valid and consistent with sample vendor master.'),
    },
    {
      id: 'unresolved_exceptions',
      label: 'Unresolved High-Risk Exceptions',
      maxWeight: 15,
      points: Math.min(15, Math.max(0, input.unresolvedExceptionPoints)),
      triggered: input.unresolvedExceptionPoints > 0,
      explanation:
        input.unresolvedExceptionReason ??
        'No unresolved high-risk exceptions associated with this invoice.',
    },
    {
      id: 'unusual_amount',
      label: 'Unusual Invoice Amounts',
      maxWeight: 15,
      points: Math.min(15, Math.max(0, input.amountAnomalyPoints)),
      triggered: input.amountAnomalyPoints > 0,
      explanation:
        input.amountAnomalyReason ??
        'Invoice total aligns with vendor historical billing average.',
    },
    {
      id: 'missing_po_grn',
      label: 'Missing PO or GRN References',
      maxWeight: 10,
      points: Math.min(10, Math.max(0, input.missingRefPoints)),
      triggered: input.missingRefPoints > 0,
      explanation:
        input.missingRefReason ??
        'Both Purchase Order and Goods Receipt / Service Entry references present.',
    },
  ];

  const rawScore = factors.reduce((sum, factor) => sum + factor.points, 0);
  const cappedScore = Math.max(0, Math.min(100, rawScore));

  return {
    invoiceId: input.invoiceId,
    vendorName: input.vendorName,
    gstin: input.gstin,
    invoiceDate: input.invoiceDate,
    amount: input.amount,
    poNumber: input.poNumber,
    grnRef: input.grnRef,
    score: cappedScore,
    tier: classifyRiskTier(cappedScore),
    factors,
    linkedExceptionIds: input.linkedExceptionIds,
  };
}

export const APPROVAL_REFERENCE_DATE = '2026-11-30';

export function determineRequiredApprovalRoles(
  invoiceAmount: number,
  riskTier?: FraudRiskTier,
): ApproverRole[] {
  const matchedRule =
    APPROVAL_ROUTING_CONFIG.rules.find(
      (rule) =>
        invoiceAmount >= rule.minAmount &&
        (rule.maxAmount === null || invoiceAmount <= rule.maxAmount),
    ) ?? APPROVAL_ROUTING_CONFIG.rules[APPROVAL_ROUTING_CONFIG.rules.length - 1];

  if (
    APPROVAL_ROUTING_CONFIG.criticalRiskRequiresCfo &&
    riskTier === 'Critical'
  ) {
    return [
      'Department Manager',
      'Finance Controller',
      'CFO / Senior Finance Approver',
    ];
  }

  return [...matchedRule.requiredRoles];
}

export function describeStageTransition(entry: ApprovalHistoryEntry): {
  stageLabel: string;
  previousStageStatus: string;
  newStageStatus: string;
} {
  if (
    entry.stageLabel &&
    entry.previousStageStatus &&
    entry.newStageStatus
  ) {
    return {
      stageLabel: entry.stageLabel,
      previousStageStatus: entry.previousStageStatus,
      newStageStatus: entry.newStageStatus,
    };
  }

  if (entry.action === 'Submitted') {
    return {
      stageLabel: 'System Routing',
      previousStageStatus: 'New',
      newStageStatus: 'Submitted',
    };
  }

  if (entry.action === 'Comment Added') {
    return {
      stageLabel: entry.approverRole,
      previousStageStatus: 'Active',
      newStageStatus: 'Comment Added',
    };
  }

  return {
    stageLabel: entry.approverRole,
    previousStageStatus: 'Pending',
    newStageStatus: entry.action,
  };
}

export function isApprovalOverdue(
  record: ApprovalRecord,
  referenceDate: string = APPROVAL_REFERENCE_DATE,
): boolean {
  if (record.status === 'Approved' || record.status === 'Rejected') {
    return false;
  }
  return record.dueDate < referenceDate;
}

export function roleToApprovalLevel(role: ApproverRole): ApprovalLevel {
  if (role === 'Department Manager') {
    return 'Level 1: Department Manager';
  }
  if (role === 'Finance Controller') {
    return 'Level 2: Finance Controller';
  }
  return 'Level 3: CFO';
}

export function canRoleActOnApproval(
  record: ApprovalRecord,
  activeRole: ApproverRole,
): { allowed: boolean; reason?: string } {
  if (record.status === 'Approved' || record.status === 'Rejected') {
    return {
      allowed: false,
      reason: `This workflow is finalized (${record.status}). No further stage decisions are permitted.`,
    };
  }

  if (record.currentApproverRole !== activeRole) {
    return {
      allowed: false,
      reason: `Currently assigned to ${record.currentApproverRole} (${record.assignedTo}). Switch the Demo Role Simulator to act on this stage.`,
    };
  }

  return { allowed: true };
}

export type ApprovalActionType =
  | 'Approve'
  | 'Reject'
  | 'Request Changes'
  | 'Escalate'
  | 'Add Comment';

export interface ApprovalActionPayload {
  actionType: ApprovalActionType;
  activeRole: ApproverRole;
  comment: string;
  hasUnresolvedCriticalException: boolean;
  seniorOverrideConfirmed?: boolean;
}

export type ApprovalActionResult =
  | { ok: true; updatedRecord: ApprovalRecord; message: string }
  | { ok: false; error: string };

export function processApprovalDecision(
  record: ApprovalRecord,
  payload: ApprovalActionPayload,
): ApprovalActionResult {
  const {
    actionType,
    activeRole,
    comment,
    hasUnresolvedCriticalException,
    seniorOverrideConfirmed = false,
  } = payload;
  const trimmedComment = comment.trim();
  const actorName = DEMO_APPROVER_PERSONAS[activeRole].name;
  const nowIso = new Date().toISOString();

  if (actionType === 'Add Comment') {
    if (!trimmedComment) {
      return {
        ok: false,
        error: 'Please enter a comment or note before submitting.',
      };
    }
    const historyEntry = {
      id: `ahist-${crypto.randomUUID()}`,
      approvalId: record.id,
      invoiceId: record.invoiceId,
      action: 'Comment Added' as ApprovalDecision,
      previousStatus: record.status,
      newStatus: record.status,
      stageLabel: activeRole,
      previousStageStatus: 'Active',
      newStageStatus: 'Comment Added',
      approverName: actorName,
      approverRole: activeRole,
      timestamp: nowIso,
      comment: trimmedComment,
    };
    return {
      ok: true,
      updatedRecord: {
        ...record,
        history: [...record.history, historyEntry],
      },
      message: 'Approval note added to audit trail.',
    };
  }

  const authCheck = canRoleActOnApproval(record, activeRole);
  if (!authCheck.allowed) {
    return {
      ok: false,
      error: authCheck.reason ?? 'Current role cannot act on this stage.',
    };
  }

  const currentStageIdx = record.stages.findIndex(
    (s) => s.role === record.currentApproverRole,
  );
  if (currentStageIdx === -1) {
    return {
      ok: false,
      error: 'Unable to locate active approval stage.',
    };
  }

  const currentStage = record.stages[currentStageIdx];
  if (
    currentStage.status === 'Completed' ||
    currentStage.status === 'Rejected'
  ) {
    return {
      ok: false,
      error: 'This stage already has a finalized decision.',
    };
  }

  if (actionType === 'Reject') {
    if (!trimmedComment) {
      return {
        ok: false,
        error: 'A rejection reason is mandatory before rejecting an invoice.',
      };
    }

    const updatedStages = record.stages.map((stage, idx) =>
      idx === currentStageIdx
        ? {
            ...stage,
            status: 'Rejected' as const,
            decision: 'Rejected' as const,
            timestamp: nowIso,
            comments: trimmedComment,
          }
        : stage,
    );

    const historyEntry = {
      id: `ahist-${crypto.randomUUID()}`,
      approvalId: record.id,
      invoiceId: record.invoiceId,
      action: 'Rejected' as ApprovalDecision,
      previousStatus: record.status,
      newStatus: 'Rejected' as ApprovalStatus,
      stageLabel: activeRole,
      previousStageStatus: currentStage.status,
      newStageStatus: 'Rejected',
      approverName: actorName,
      approverRole: activeRole,
      timestamp: nowIso,
      comment: trimmedComment,
    };

    return {
      ok: true,
      updatedRecord: {
        ...record,
        status: 'Rejected',
        stages: updatedStages,
        history: [...record.history, historyEntry],
      },
      message: `Approval ${record.id} marked as Rejected.`,
    };
  }

  if (actionType === 'Request Changes') {
    if (!trimmedComment) {
      return {
        ok: false,
        error: 'Please enter a comment explaining the requested changes.',
      };
    }

    const prevStageIdx = currentStageIdx > 0 ? currentStageIdx - 1 : 0;
    const prevStage = record.stages[prevStageIdx];

    const updatedStages = record.stages.map((stage, idx) => {
      if (idx === currentStageIdx) {
        return {
          ...stage,
          status: 'Pending' as const,
          decision: 'Changes Requested' as const,
          timestamp: nowIso,
          comments: trimmedComment,
        };
      }
      if (currentStageIdx > 0 && idx === prevStageIdx) {
        return {
          ...stage,
          status: 'Pending' as const,
        };
      }
      return stage;
    });

    const historyEntry = {
      id: `ahist-${crypto.randomUUID()}`,
      approvalId: record.id,
      invoiceId: record.invoiceId,
      action: 'Changes Requested' as ApprovalDecision,
      previousStatus: record.status,
      newStatus: 'Changes Requested' as ApprovalStatus,
      stageLabel: activeRole,
      previousStageStatus: currentStage.status,
      newStageStatus: 'Changes Requested',
      approverName: actorName,
      approverRole: activeRole,
      timestamp: nowIso,
      comment: trimmedComment,
    };

    return {
      ok: true,
      updatedRecord: {
        ...record,
        status: 'Changes Requested',
        currentLevel: prevStage.stageLabel,
        currentApproverRole: prevStage.role,
        assignedTo: prevStage.assignedPerson,
        stages: updatedStages,
        history: [...record.history, historyEntry],
      },
      message: `Returned ${record.id} to ${prevStage.role} with requested changes.`,
    };
  }

  if (actionType === 'Escalate') {
    if (!trimmedComment) {
      return {
        ok: false,
        error: 'Please enter an escalation reason.',
      };
    }

    const targetIdx = Math.min(currentStageIdx + 1, record.stages.length - 1);
    const targetStage = record.stages[targetIdx];

    const updatedStages = record.stages.map((stage, idx) => {
      if (idx === currentStageIdx && currentStageIdx !== targetIdx) {
        return {
          ...stage,
          status: 'Escalated' as const,
          decision: 'Escalated' as const,
          timestamp: nowIso,
          comments: trimmedComment,
        };
      }
      if (idx === targetIdx) {
        return {
          ...stage,
          required: true,
          status: 'Pending' as const,
          ...(currentStageIdx === targetIdx
            ? {
                decision: 'Escalated' as const,
                timestamp: nowIso,
                comments: trimmedComment,
              }
            : {}),
        };
      }
      return stage;
    });

    const historyEntry = {
      id: `ahist-${crypto.randomUUID()}`,
      approvalId: record.id,
      invoiceId: record.invoiceId,
      action: 'Escalated' as ApprovalDecision,
      previousStatus: record.status,
      newStatus: 'Escalated' as ApprovalStatus,
      stageLabel: activeRole,
      previousStageStatus: currentStage.status,
      newStageStatus: 'Escalated',
      approverName: actorName,
      approverRole: activeRole,
      timestamp: nowIso,
      comment: trimmedComment,
    };

    return {
      ok: true,
      updatedRecord: {
        ...record,
        status: 'Escalated',
        currentLevel: targetStage.stageLabel,
        currentApproverRole: targetStage.role,
        assignedTo: targetStage.assignedPerson,
        stages: updatedStages,
        history: [...record.history, historyEntry],
      },
      message: `Escalated ${record.id} to ${targetStage.role}.`,
    };
  }

  // Approve action
  const nextRequiredIdx = record.stages.findIndex(
    (s, idx) => idx > currentStageIdx && s.required && s.status !== 'Completed',
  );
  const isFinalApproval = nextRequiredIdx === -1;

  if (
    isFinalApproval &&
    hasUnresolvedCriticalException &&
    APPROVAL_ROUTING_CONFIG.blockFinalApprovalOnCriticalException
  ) {
    if (
      activeRole !== 'CFO / Senior Finance Approver' ||
      !APPROVAL_ROUTING_CONFIG.allowSeniorOverrideForCriticalException
    ) {
      return {
        ok: false,
        error:
          'Policy Block: Cannot grant final approval while unresolved Critical exceptions remain open. Resolve the exception in Phase 3 or escalate to the CFO.',
      };
    }
    if (!seniorOverrideConfirmed) {
      return {
        ok: false,
        error:
          'Policy Block: Confirm the Senior Approver Policy Override checkbox and enter justification to override an unresolved Critical exception.',
      };
    }
    if (!trimmedComment) {
      return {
        ok: false,
        error:
          'Override rationale comment is mandatory when overriding an unresolved Critical exception.',
      };
    }
  }

  const approvalComment =
    trimmedComment ||
    `${activeRole} approved stage (${record.invoiceId}).`;

  const updatedStages = record.stages.map((stage, idx) =>
    idx === currentStageIdx
      ? {
          ...stage,
          status: 'Completed' as const,
          decision: 'Approved' as const,
          timestamp: nowIso,
          comments: approvalComment,
        }
      : stage,
  );

  const nextStatus: ApprovalStatus = isFinalApproval ? 'Approved' : 'Pending';
  const nextStage = isFinalApproval
    ? currentStage
    : updatedStages[nextRequiredIdx];

  const submittedMs = new Date(`${record.submittedDate}T09:00:00`).getTime();
  const turnaroundHours = isFinalApproval
    ? Math.max(
        1,
        Math.round((Date.now() - submittedMs) / (1000 * 60 * 60)),
      )
    : record.turnaroundHours;

  const historyEntry = {
    id: `ahist-${crypto.randomUUID()}`,
    approvalId: record.id,
    invoiceId: record.invoiceId,
    action: 'Approved' as ApprovalDecision,
    previousStatus: record.status,
    newStatus: nextStatus,
    stageLabel: activeRole,
    previousStageStatus: currentStage.status,
    newStageStatus: 'Approved',
    approverName: actorName,
    approverRole: activeRole,
    timestamp: nowIso,
    comment:
      isFinalApproval && hasUnresolvedCriticalException && seniorOverrideConfirmed
        ? `[Senior Override] ${approvalComment}`
        : approvalComment,
  };

  return {
    ok: true,
    updatedRecord: {
      ...record,
      status: nextStatus,
      currentLevel: nextStage.stageLabel,
      currentApproverRole: nextStage.role,
      assignedTo: nextStage.assignedPerson,
      turnaroundHours,
      stages: updatedStages,
      history: [...record.history, historyEntry],
    },
    message: isFinalApproval
      ? `Approval ${record.id} finalized as Approved.`
      : `Stage approved. Routed to ${nextStage.role} (${nextStage.assignedPerson}).`,
  };
}

/**
 * Finance service abstraction layer.
 * Replace mock returns with `apiClient.get(...)` / `apiClient.post(...)` calls
 * once FastAPI endpoints are deployed.
 */
export const financeService = {
  async getDashboardOverview(): Promise<DashboardOverviewData> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<DashboardOverviewData>('/dashboard/overview');
    // return data;
    void apiClient;
    return Promise.resolve(MOCK_DASHBOARD_OVERVIEW);
  },

  async getRecentInvoices(): Promise<InvoiceRecord[]> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<InvoiceRecord[]>('/invoices');
    // return data;
    return Promise.resolve(MOCK_DASHBOARD_OVERVIEW.recentInvoices);
  },

  async getManagedInvoices(): Promise<ManagedInvoice[]> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<ManagedInvoice[]>('/invoices/managed');
    // return data;
    return Promise.resolve(MOCK_MANAGED_INVOICES);
  },

  async createSimulatedUploadedInvoice(
    file: File,
    previewUrl: string,
    sequenceIndex: number,
  ): Promise<ManagedInvoice> {
    // Future FastAPI integration:
    // const formData = new FormData();
    // formData.append('file', file);
    // const { data } = await apiClient.post<ManagedInvoice>('/invoices/upload', formData);
    // return data;
    const now = new Date();
    const isoDate = now.toISOString().slice(0, 10);
    const dueDateObj = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const dueDate = dueDateObj.toISOString().slice(0, 10);
    const invoiceNum = `INV-2026-${4830 + sequenceIndex}`;
    const poNum = `PO-908${20 + sequenceIndex}`;
    const subtotal = 425000 + sequenceIndex * 65000;
    const tax = Math.round(subtotal * 0.18);
    const total = subtotal + tax;

    return Promise.resolve({
      id: invoiceNum,
      vendor: `Uploaded Document (${file.name.replace(/\.[^.]+$/, '')})`,
      vendorCategory: 'Local Upload Simulation',
      gstin: '27AABCU9603R1ZM',
      invoiceDate: isoDate,
      dueDate,
      poNumber: poNum,
      subtotalAmount: subtotal,
      taxAmount: tax,
      totalAmount: total,
      currency: 'INR',
      riskScore: 28,
      riskLevel: 'Low',
      processingStatus: 'Pending',
      uploadStatus: 'Uploaded',
      lastUpdated: now.toISOString(),
      processingNotes:
        'Uploaded locally in frontend simulation mode. Queued for backend OCR and agent processing.',
      documentUrl: previewUrl,
      documentName: file.name,
      documentMimeType: file.type,
      documentSizeBytes: file.size,
      extractedFields: [
        {
          label: 'Source File',
          value: file.name,
          confidence: 'Simulated Preview',
        },
        {
          label: 'Vendor Legal Name',
          value: `Uploaded Document (${file.name.replace(/\.[^.]+$/, '')})`,
          confidence: 'Sample Data',
        },
        {
          label: 'GSTIN',
          value: '27AABCU9603R1ZM',
          confidence: 'Sample Data',
        },
        {
          label: 'Tax Split',
          value: `IGST 18% (₹${tax.toLocaleString('en-IN')})`,
          confidence: 'Sample Data',
        },
        {
          label: 'Extraction Engine',
          value: 'Not Connected (Frontend Simulation)',
          confidence: 'Pending Backend',
        },
      ],
    });
  },

  async getNotifications(): Promise<NotificationItem[]> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<NotificationItem[]>('/notifications');
    // return data;
    return Promise.resolve(MOCK_NOTIFICATIONS);
  },

  async getExceptions(): Promise<ExceptionRecord[]> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<ExceptionRecord[]>('/exceptions');
    // return data;
    return Promise.resolve(MOCK_EXCEPTIONS);
  },

  async getMonthlyExceptionTrends(): Promise<MonthlyExceptionTrendPoint[]> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<MonthlyExceptionTrendPoint[]>('/exceptions/trends');
    // return data;
    return Promise.resolve(MONTHLY_EXCEPTION_TRENDS);
  },

  async getInvoiceRiskAssessments(): Promise<InvoiceRiskAssessment[]> {
    return Promise.resolve(INVOICE_RISK_INPUTS.map(evaluateInvoiceRisk));
  },

  async getDuplicateDetections(): Promise<DuplicateDetectionRecord[]> {
    return Promise.resolve(MOCK_DUPLICATE_DETECTIONS);
  },

  async getVendorRiskProfiles(): Promise<VendorRiskProfile[]> {
    return Promise.resolve(MOCK_VENDOR_RISK_PROFILES);
  },

  async getGstinValidations(): Promise<GstinValidationRecord[]> {
    return Promise.resolve(MOCK_GSTIN_VALIDATIONS);
  },

  async getTransactionAnomalies(): Promise<TransactionAnomalyRecord[]> {
    return Promise.resolve(MOCK_TRANSACTION_ANOMALIES);
  },

  async getFraudAlerts(): Promise<FraudAlertRecord[]> {
    return Promise.resolve(MOCK_FRAUD_ALERTS);
  },

  async getMonthlyRiskTrends(): Promise<MonthlyRiskTrendPoint[]> {
    return Promise.resolve(MONTHLY_RISK_TRENDS);
  },

  async getApprovals(): Promise<ApprovalRecord[]> {
    // Future FastAPI integration:
    // const { data } = await apiClient.get<ApprovalRecord[]>('/approvals');
    // return data;
    return Promise.resolve(MOCK_APPROVALS);
  },

  async getMonthlyApprovalTrends(): Promise<MonthlyApprovalTrendPoint[]> {
    return Promise.resolve(MONTHLY_APPROVAL_TRENDS);
  },
};
