export type InvoiceStatus = 'Processed' | 'Pending' | 'Exception' | 'Rejected';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export type TrendDirection = 'up' | 'down' | 'neutral';

export type KpiTone = 'blue' | 'indigo' | 'amber' | 'rose' | 'emerald';

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  delta: string;
  comparisonText: string;
  trend: TrendDirection;
  /** Whether an upward change is positive in business terms */
  positiveIsGood: boolean;
  tone: KpiTone;
  icon: 'file-check' | 'indian-rupee' | 'clock' | 'alert-triangle' | 'shield-alert';
}

export interface MonthlyProcessingPoint {
  month: string;
  processed: number;
  pending: number;
  rejected: number;
}

export interface ExceptionCategoryItem {
  name:
    | 'PO Mismatch'
    | 'GRN Mismatch'
    | 'Tax Discrepancy'
    | 'Duplicate Invoice'
    | 'Policy Violation';
  count: number;
  percentage: number;
  color: string;
}

export interface InvoiceRecord {
  id: string;
  vendor: string;
  vendorCategory: string;
  poNumber: string;
  date: string;
  amount: number;
  currency: 'INR';
  riskScore: number;
  riskLevel: RiskLevel;
  status: InvoiceStatus;
  exceptionReason?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  unread: boolean;
  targetPath: string;
}

export interface DashboardOverviewData {
  kpis: KpiMetric[];
  processingSeries: MonthlyProcessingPoint[];
  exceptionDistribution: ExceptionCategoryItem[];
  recentInvoices: InvoiceRecord[];
}

export type ManagedInvoiceStatus = 'Processed' | 'Pending' | 'Failed';

export type UploadStatus = 'Uploaded' | 'Sample Record';

export type UploadFileState =
  | 'queued'
  | 'uploading'
  | 'processing'
  | 'completed'
  | 'error';

export interface ExtractedInvoiceField {
  label: string;
  value: string;
  confidence: string;
}

export interface ManagedInvoice {
  id: string;
  vendor: string;
  vendorCategory: string;
  gstin: string;
  invoiceDate: string;
  dueDate: string;
  poNumber: string;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: 'INR';
  riskScore: number;
  riskLevel: RiskLevel;
  processingStatus: ManagedInvoiceStatus;
  uploadStatus: UploadStatus;
  lastUpdated: string;
  processingNotes?: string;
  documentUrl?: string;
  documentName?: string;
  documentMimeType?: string;
  documentSizeBytes?: number;
  extractedFields: ExtractedInvoiceField[];
}

export interface QueuedUploadItem {
  localId: string;
  file: File;
  name: string;
  size: number;
  mimeType: string;
  progress: number;
  state: UploadFileState;
  error?: string;
  previewUrl?: string;
}

export type ExceptionCategory =
  | 'PO Amount Mismatch'
  | 'GRN Quantity Mismatch'
  | 'GST / Tax Discrepancy'
  | 'Duplicate Invoice'
  | 'Missing Purchase Order'
  | 'Missing Goods Receipt Note'
  | 'Expense Policy Violation'
  | 'Vendor Information Mismatch';

export type ExceptionSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type ExceptionResolutionStatus =
  | 'Open'
  | 'Under Review'
  | 'Resolved'
  | 'Rejected';

export interface ExceptionFinancialComparison {
  invoiceAmount: number;
  purchaseOrderAmount: number | null;
  goodsReceiptAmount: number | null;
  taxAmount: number;
  gstRateLabel: string;
  differenceDetected: number;
}

export interface SupportingDocumentSummary {
  invoiceRef: string;
  invoiceDate: string;
  vendorGstin: string;
  poRef: string;
  poStatus: string;
  grnRef: string;
  grnStatus: string;
  costCenter: string;
}

export interface InvestigationHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
  statusAfter: ExceptionResolutionStatus;
}

export interface ExceptionRecord {
  id: string;
  invoiceId: string;
  vendorName: string;
  category: ExceptionCategory;
  description: string;
  financialImpact: number;
  severity: ExceptionSeverity;
  detectionDate: string;
  resolutionStatus: ExceptionResolutionStatus;
  financialComparison: ExceptionFinancialComparison;
  detectionExplanation: string;
  supportingDocuments: SupportingDocumentSummary;
  recommendedResolution: string[];
  investigationHistory: InvestigationHistoryEntry[];
}

export interface MonthlyExceptionTrendPoint {
  month: string;
  detected: number;
  resolved: number;
  critical: number;
}

export type FraudRiskTier = 'Low' | 'Medium' | 'High' | 'Critical';

export type RiskFactorId =
  | 'duplicate_indicator'
  | 'gstin_inconsistency'
  | 'unusual_amount'
  | 'vendor_inconsistency'
  | 'missing_po_grn'
  | 'unresolved_exceptions';

export interface RiskFactorContribution {
  id: RiskFactorId;
  label: string;
  maxWeight: number;
  points: number;
  triggered: boolean;
  explanation: string;
}

export interface InvoiceRiskInput {
  invoiceId: string;
  vendorName: string;
  gstin: string;
  invoiceDate: string;
  amount: number;
  poNumber: string | null;
  grnRef: string | null;
  duplicateMatchScore: number;
  duplicateReason?: string;
  gstinIssuePoints: number;
  gstinReason?: string;
  amountAnomalyPoints: number;
  amountAnomalyReason?: string;
  vendorMismatchPoints: number;
  vendorMismatchReason?: string;
  missingRefPoints: number;
  missingRefReason?: string;
  unresolvedExceptionPoints: number;
  unresolvedExceptionReason?: string;
  linkedExceptionIds: string[];
}

export interface InvoiceRiskAssessment {
  invoiceId: string;
  vendorName: string;
  gstin: string;
  invoiceDate: string;
  amount: number;
  poNumber: string | null;
  grnRef: string | null;
  score: number;
  tier: FraudRiskTier;
  factors: RiskFactorContribution[];
  linkedExceptionIds: string[];
}

export type DuplicateMatchType =
  | 'Repeated Invoice Number'
  | 'Repeated Vendor + Invoice Number'
  | 'Similar Vendor Amount'
  | 'Rapid Repeated Submission';

export interface DuplicateDetectionRecord {
  id: string;
  originalInvoiceId: string;
  duplicateInvoiceId: string;
  vendorName: string;
  amount: number;
  matchType: DuplicateMatchType;
  detectionReason: string;
  severity: FraudRiskTier;
  linkedAlertId: string;
}

export interface VendorRelatedInvoiceItem {
  invoiceId: string;
  date: string;
  amount: number;
  status: string;
  riskScore: number;
}

export interface VendorRiskProfile {
  id: string;
  vendorName: string;
  gstin: string;
  category: string;
  totalInvoices: number;
  totalInvoiceValue: number;
  averageInvoiceValue: number;
  riskScore: number;
  riskTier: FraudRiskTier;
  associatedExceptions: number;
  bankVerificationNote: string;
  riskIndicators: string[];
  relatedInvoices: VendorRelatedInvoiceItem[];
}

export type GstinValidationStatus =
  | 'Valid Format'
  | 'Invalid Format'
  | 'Vendor GSTIN Mismatch'
  | 'Inconsistent GSTIN';

export interface GstinValidationRecord {
  id: string;
  vendorName: string;
  gstin: string;
  expectedGstin?: string;
  validationStatus: GstinValidationStatus;
  associatedInvoiceId: string;
  reason: string;
  severity: FraudRiskTier;
}

export type TransactionAnomalyType =
  | 'Amount Spike vs. Historical Avg'
  | 'Short-Window Burst Submissions'
  | 'Repeated Identical Amounts'
  | 'Sudden Billing Pattern Shift'
  | 'Unusual Invoice Frequency';

export interface TransactionAnomalyRecord {
  id: string;
  anomalyType: TransactionAnomalyType;
  vendorName: string;
  invoiceId: string;
  amount: number;
  historicalBaseline: string;
  reason: string;
  severity: FraudRiskTier;
  detectedAt: string;
}

export type FraudAlertCategory =
  | 'Duplicate Submission'
  | 'GSTIN Irregularity'
  | 'Amount Anomaly'
  | 'Vendor Master Mismatch'
  | 'Control Bypass (PO/GRN)'
  | 'Exception Escalation';

export type FraudAlertStatus =
  | 'Open'
  | 'Investigating'
  | 'Escalated'
  | 'Resolved';

export interface FraudInvestigationHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
  statusAfter: FraudAlertStatus;
}

export interface FraudAlertRecord {
  id: string;
  invoiceId: string;
  vendorName: string;
  category: FraudAlertCategory;
  riskScore: number;
  severity: FraudRiskTier;
  detectionDate: string;
  status: FraudAlertStatus;
  summary: string;
  relatedInvoiceIds: string[];
  duplicateRefs: string[];
  associatedExceptionIds: string[];
  recommendedActions: string[];
  investigationHistory: FraudInvestigationHistoryEntry[];
}

export interface MonthlyRiskTrendPoint {
  month: string;
  alerts: number;
  highCritical: number;
  resolved: number;
}

export type SortDirection = 'asc' | 'desc';

export type ApproverRole =
  | 'Department Manager'
  | 'Finance Controller'
  | 'CFO / Senior Finance Approver';

export type ApprovalLevel =
  | 'Level 1: Department Manager'
  | 'Level 2: Finance Controller'
  | 'Level 3: CFO';

export type ApprovalStageStatus =
  | 'Completed'
  | 'Pending'
  | 'Rejected'
  | 'Escalated'
  | 'Not Required';

export type ApprovalStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Changes Requested'
  | 'Escalated';

export type ApprovalDecision =
  | 'Submitted'
  | 'Approved'
  | 'Rejected'
  | 'Changes Requested'
  | 'Escalated'
  | 'Comment Added';

export interface ApprovalStage {
  levelNumber: 1 | 2 | 3;
  role: ApproverRole;
  stageLabel: ApprovalLevel;
  assignedPerson: string;
  required: boolean;
  status: ApprovalStageStatus;
  decision?: 'Approved' | 'Rejected' | 'Changes Requested' | 'Escalated';
  timestamp?: string;
  comments?: string;
}

export interface ApprovalHistoryEntry {
  id: string;
  approvalId: string;
  invoiceId: string;
  action: ApprovalDecision;
  previousStatus: ApprovalStatus;
  newStatus: ApprovalStatus;
  stageLabel?: string;
  previousStageStatus?: string;
  newStageStatus?: string;
  approverName: string;
  approverRole: ApproverRole | 'System';
  timestamp: string;
  comment: string;
}

export interface ApprovalRoutingRule {
  id: string;
  name: string;
  minAmount: number;
  maxAmount: number | null;
  requiredRoles: ApproverRole[];
  description: string;
}

export interface ApprovalRecord {
  id: string;
  invoiceId: string;
  vendorName: string;
  department: string;
  invoiceAmount: number;
  currentLevel: ApprovalLevel;
  currentApproverRole: ApproverRole;
  assignedTo: string;
  submittedDate: string;
  dueDate: string;
  status: ApprovalStatus;
  turnaroundHours?: number;
  routingReason: string;
  stages: ApprovalStage[];
  documentReference: string;
  linkedExceptionIds: string[];
  linkedFraudAlertIds: string[];
  history: ApprovalHistoryEntry[];
}

export interface MonthlyApprovalTrendPoint {
  month: string;
  approved: number;
  pending: number;
  rejected: number;
}

export type AuditActorType = 'User' | 'System' | 'AI Agent';

export type AuditSeverity =
  | 'Critical'
  | 'High'
  | 'Medium'
  | 'Low'
  | 'Informational';

export type AuditEventStatus = 'Success' | 'Failed' | 'Pending';

export type AuditModule =
  | 'Invoice Management'
  | 'Exception Management'
  | 'Fraud & Risk Detection'
  | 'Approval Workflow'
  | 'System Operations';

export type AuditActionType =
  | 'Created'
  | 'Updated'
  | 'Approved'
  | 'Rejected'
  | 'Escalated'
  | 'Resolved'
  | 'Deleted'
  | 'Exported'
  | 'Login / Access'
  | 'System Generated';

export type AuditEntityType =
  | 'Invoice'
  | 'Exception'
  | 'Fraud Alert'
  | 'Approval'
  | 'Audit Report'
  | 'Dashboard Report'
  | 'Session';

export type AuditAccessRole =
  | 'Finance Administrator'
  | 'CFO / Senior Finance Approver'
  | 'Finance Controller'
  | 'Department Manager'
  | 'Accounts Payable User';

export type AuditEventValue = Record<string, string | number | boolean | null> | string;

export interface AuditEvent {
  id: string;
  eventType: string;
  module: AuditModule;
  action: AuditActionType;
  description: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  actorType: AuditActorType;
  entityType: AuditEntityType;
  entityId: string;
  invoiceId?: string;
  exceptionId?: string;
  fraudAlertId?: string;
  approvalId?: string;
  previousValue?: AuditEventValue;
  newValue?: AuditEventValue;
  severity: AuditSeverity;
  status: AuditEventStatus;
  timestamp: string;
  ipAddress: string;
  source: string;
  origin: 'Seeded' | 'Live Session';
  reason?: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface CreateAuditEventInput {
  eventType: string;
  module: AuditModule;
  action: AuditActionType;
  description: string;
  actorId?: string;
  actorName: string;
  actorRole: string;
  actorType: AuditActorType;
  entityType: AuditEntityType;
  entityId: string;
  invoiceId?: string;
  exceptionId?: string;
  fraudAlertId?: string;
  approvalId?: string;
  previousValue?: AuditEventValue;
  newValue?: AuditEventValue;
  severity: AuditSeverity;
  status: AuditEventStatus;
  source: string;
  reason?: string;
  metadata?: Record<string, string | number | boolean>;
  timestamp?: string;
}

export interface AuditSummaryMetrics {
  totalEvents: number;
  userActions: number;
  systemEvents: number;
  aiAgentEvents: number;
  criticalEvents: number;
  failedActions: number;
  todayActivities: number;
}

export interface AuditTrendPoint {
  label: string;
  total: number;
  userActions: number;
  systemEvents: number;
  critical: number;
}
