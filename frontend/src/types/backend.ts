/**
 * TypeScript contract interfaces aligned with UC77-Member1-Backend
 * (app/models/contracts.py and docs/FRONTEND_HANDOFF.md).
 */

export type BackendIntegrationMode = 'mock' | 'http';

export interface BackendHealthResponse {
  status: string;
  integration_mode: BackendIntegrationMode;
  authentication_enabled: boolean;
}

export type BackendWorkflowStatus =
  | 'submitted'
  | 'running'
  | 'correction_required'
  | 'pending_approval'
  | 'held'
  | 'validated'
  | 'approved'
  | 'rejected'
  | 'failed';

export type BackendDocumentKind = 'invoice' | 'expense';

export type BackendVendorRisk = 'unknown' | 'low' | 'high';

export interface BackendDocumentPayload {
  kind: BackendDocumentKind;
  invoice_number?: string | null;
  vendor_id?: string | null;
  employee_id?: string | null;
  /** Financial amounts must be decimal strings, e.g. "120000.00" */
  amount?: string | null;
  currency?: string;
  /** PO amount must be a decimal string, e.g. "120000.00" */
  po_amount?: string | null;
  po_currency?: string | null;
  /** Opaque storage reference, never fetched by the orchestrator */
  document_ref?: string | null;
  vendor_risk?: BackendVendorRisk;
  payment_details_changed?: boolean;
}

export type BackendFindingSeverity = 'info' | 'warning' | 'high';

export interface BackendFinding {
  code: string;
  message: string;
  severity: BackendFindingSeverity;
  source: string;
}

export type BackendAgentName = 'document' | 'reconciliation' | 'fraud' | 'policy';

export type BackendAgentMode = 'mock' | 'service';

export interface BackendAgentResult {
  schema_version: '1.0';
  correlation_id: string;
  agent: BackendAgentName;
  mode: BackendAgentMode;
  findings: BackendFinding[];
  extracted_document: BackendDocumentPayload | null;
  recommendation: string;
}

export interface BackendAuditEntry {
  sequence: number;
  event: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface BackendWorkflowSummary {
  id: string;
  correlation_id: string;
  status: BackendWorkflowStatus;
  document: BackendDocumentPayload;
  reason: string;
  /** Backend never authorizes or executes payment */
  payment_authorized: false;
  created_at: string;
  updated_at: string;
}

export interface BackendWorkflowView extends BackendWorkflowSummary {
  findings: BackendFinding[];
  results: Partial<Record<BackendAgentName, BackendAgentResult>>;
  audit: BackendAuditEntry[];
}

export interface BackendWorkflowPage {
  items: BackendWorkflowSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface BackendWorkflowQueryParams {
  status?: BackendWorkflowStatus;
  limit?: number;
  offset?: number;
}

export interface BackendApprovalsQueryParams {
  limit?: number;
  offset?: number;
}

export type BackendApprovalDecision = 'approve' | 'reject';

export interface BackendApprovalRequest {
  decision: BackendApprovalDecision;
  reason: string;
  reviewer: string;
}

export interface BackendRequestOptions {
  correlationId?: string;
}

export interface FastApiValidationItem {
  loc?: Array<string | number>;
  msg?: string;
  type?: string;
}

export type BackendErrorKind =
  | 'validation'
  | 'conflict'
  | 'not_found'
  | 'auth'
  | 'unavailable'
  | 'timeout'
  | 'network'
  | 'contract'
  | 'unknown';
