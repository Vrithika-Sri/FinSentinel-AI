import axios from 'axios';
import type {
  BackendApprovalRequest,
  BackendApprovalsQueryParams,
  BackendDocumentPayload,
  BackendErrorKind,
  BackendHealthResponse,
  BackendRequestOptions,
  BackendWorkflowPage,
  BackendWorkflowQueryParams,
  BackendWorkflowSummary,
  BackendWorkflowView,
  FastApiValidationItem,
} from '../types/backend';
import { apiClient } from './apiClient';

export const WORKFLOW_ANALYSIS_TIMEOUT_MS = 75000;

const CORRELATION_ID_REGEX = /^[a-zA-Z0-9._-]{1,100}$/;

/**
 * Typed error representing FastAPI / network failures from UC77-Member1-Backend.
 */
export class BackendApiError extends Error {
  readonly kind: BackendErrorKind;
  readonly statusCode: number | null;
  readonly validationDetails: FastApiValidationItem[];
  readonly correlationId: string | null;

  constructor(params: {
    message: string;
    kind: BackendErrorKind;
    statusCode: number | null;
    validationDetails?: FastApiValidationItem[];
    correlationId?: string | null;
  }) {
    super(params.message);
    this.name = 'BackendApiError';
    this.kind = params.kind;
    this.statusCode = params.statusCode;
    this.validationDetails = params.validationDetails ?? [];
    this.correlationId = params.correlationId ?? null;
  }
}

function buildHeaders(
  options?: BackendRequestOptions,
): Record<string, string> | undefined {
  const raw = options?.correlationId?.trim();
  if (!raw || !CORRELATION_ID_REGEX.test(raw)) {
    return undefined;
  }
  return {
    'X-Correlation-ID': raw,
  };
}

function trimDecimalString(value: string): string {
  return value.trim();
}

function sanitizeDocumentPayload(
  payload: BackendDocumentPayload,
): BackendDocumentPayload {
  const sanitized: BackendDocumentPayload = {
    kind: payload.kind,
  };

  if (payload.invoice_number !== undefined) {
    sanitized.invoice_number = payload.invoice_number;
  }
  if (payload.vendor_id !== undefined) {
    sanitized.vendor_id = payload.vendor_id;
  }
  if (payload.employee_id !== undefined) {
    sanitized.employee_id = payload.employee_id;
  }
  if (payload.amount !== undefined) {
    sanitized.amount =
      payload.amount === null ? null : trimDecimalString(payload.amount);
  }
  if (payload.currency !== undefined) {
    sanitized.currency = payload.currency.trim();
  }
  if (payload.po_amount !== undefined) {
    sanitized.po_amount =
      payload.po_amount === null
        ? null
        : trimDecimalString(payload.po_amount);
  }
  if (payload.po_currency !== undefined) {
    sanitized.po_currency =
      payload.po_currency === null ? null : payload.po_currency.trim();
  }
  if (payload.document_ref !== undefined) {
    sanitized.document_ref = payload.document_ref;
  }
  if (payload.vendor_risk !== undefined) {
    sanitized.vendor_risk = payload.vendor_risk;
  }
  if (payload.payment_details_changed !== undefined) {
    sanitized.payment_details_changed = payload.payment_details_changed;
  }

  return sanitized;
}

function assertPaymentNotAuthorized<T extends BackendWorkflowSummary>(
  workflow: T,
): T {
  if (workflow.payment_authorized !== false) {
    throw new BackendApiError({
      message:
        'Contract violation: backend returned payment_authorized !== false. Approval never authorizes payment.',
      kind: 'contract',
      statusCode: null,
      correlationId: workflow.correlation_id ?? null,
    });
  }
  return workflow;
}

function parseFastApiDetail(detail: unknown): {
  message: string | null;
  validationDetails: FastApiValidationItem[];
} {
  if (typeof detail === 'string' && detail.trim()) {
    return { message: detail, validationDetails: [] };
  }

  if (Array.isArray(detail)) {
    const items: FastApiValidationItem[] = [];
    const parts: string[] = [];

    detail.forEach((entry) => {
      if (typeof entry === 'string') {
        parts.push(entry);
        return;
      }
      if (entry && typeof entry === 'object') {
        const record = entry as FastApiValidationItem;
        items.push(record);
        const loc = Array.isArray(record.loc) ? record.loc.join('.') : '';
        const msg = typeof record.msg === 'string' ? record.msg : 'Invalid input';
        parts.push(loc ? `${loc}: ${msg}` : msg);
      }
    });

    return {
      message: parts.length > 0 ? parts.join('; ') : null,
      validationDetails: items,
    };
  }

  return {
    message: null,
    validationDetails: [],
  };
}

export function normalizeBackendError(error: unknown): BackendApiError {
  if (error instanceof BackendApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const responseCorrelationId =
      typeof error.response?.headers?.['x-correlation-id'] === 'string'
        ? error.response.headers['x-correlation-id']
        : null;

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new BackendApiError({
        message:
          'Request timed out. If workflow analysis was running, poll GET /workflows/{id} before retrying.',
        kind: 'timeout',
        statusCode: null,
        correlationId: responseCorrelationId,
      });
    }

    if (!error.response) {
      return new BackendApiError({
        message:
          'Unable to reach the backend API. Verify the FastAPI server is running and CORS allows this origin.',
        kind: 'network',
        statusCode: null,
        correlationId: responseCorrelationId,
      });
    }

    const status = error.response.status;
    const responseData = error.response.data as
      | { detail?: unknown }
      | undefined;
    const parsed = parseFastApiDetail(responseData?.detail);

    if (status === 422) {
      return new BackendApiError({
        message: parsed.message ?? 'Validation error (422).',
        kind: 'validation',
        statusCode: 422,
        validationDetails: parsed.validationDetails,
        correlationId: responseCorrelationId,
      });
    }

    if (status === 409) {
      return new BackendApiError({
        message:
          parsed.message ??
          'Workflow state conflict (409). Refresh current status before retrying.',
        kind: 'conflict',
        statusCode: 409,
        correlationId: responseCorrelationId,
      });
    }

    if (status === 404) {
      return new BackendApiError({
        message: parsed.message ?? 'Workflow not found (404).',
        kind: 'not_found',
        statusCode: 404,
        correlationId: responseCorrelationId,
      });
    }

    if (status === 401 || status === 403) {
      return new BackendApiError({
        message:
          parsed.message ??
          (status === 401
            ? 'Authentication required (401).'
            : 'Insufficient approval permissions (403).'),
        kind: 'auth',
        statusCode: status,
        correlationId: responseCorrelationId,
      });
    }

    if (status === 503) {
      return new BackendApiError({
        message:
          parsed.message ?? 'Backend service or database unavailable (503).',
        kind: 'unavailable',
        statusCode: 503,
        correlationId: responseCorrelationId,
      });
    }

    return new BackendApiError({
      message:
        parsed.message ?? `Backend request failed with status ${status}.`,
      kind: 'unknown',
      statusCode: status,
      correlationId: responseCorrelationId,
    });
  }

  if (error instanceof Error) {
    return new BackendApiError({
      message: error.message,
      kind: 'unknown',
      statusCode: null,
    });
  }

  return new BackendApiError({
    message: 'An unexpected error occurred while communicating with the backend.',
    kind: 'unknown',
    statusCode: null,
  });
}

/**
 * Additive FastAPI client service for UC77-Member1-Backend (/api/v1).
 * Uses the shared Axios apiClient without altering existing mock services.
 */
export const backendWorkflowService = {
  /** 1. GET /health */
  async checkHealth(
    options?: BackendRequestOptions,
  ): Promise<BackendHealthResponse> {
    try {
      const { data } = await apiClient.get<BackendHealthResponse>('/health', {
        headers: buildHeaders(options),
      });
      return data;
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 2. POST /documents */
  async submitDocument(
    document: BackendDocumentPayload,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowView> {
    try {
      const body = sanitizeDocumentPayload(document);
      const { data } = await apiClient.post<BackendWorkflowView>(
        '/documents',
        body,
        {
          headers: buildHeaders(options),
        },
      );
      return assertPaymentNotAuthorized(data);
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 3. POST /workflows/{workflow_id}/analyze (75s timeout > 60s backend limit) */
  async analyzeWorkflow(
    workflowId: string,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowView> {
    try {
      const { data } = await apiClient.post<BackendWorkflowView>(
        `/workflows/${encodeURIComponent(workflowId)}/analyze`,
        undefined,
        {
          timeout: WORKFLOW_ANALYSIS_TIMEOUT_MS,
          headers: buildHeaders(options),
        },
      );
      return assertPaymentNotAuthorized(data);
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 4. GET /workflows */
  async getWorkflowHistory(
    params?: BackendWorkflowQueryParams,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowPage> {
    try {
      const { data } = await apiClient.get<BackendWorkflowPage>('/workflows', {
        params: {
          limit: params?.limit ?? 50,
          offset: params?.offset ?? 0,
          ...(params?.status ? { status: params.status } : {}),
        },
        headers: buildHeaders(options),
      });
      return {
        ...data,
        items: data.items.map(assertPaymentNotAuthorized),
      };
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 5. GET /workflows/{workflow_id} */
  async getWorkflowStatus(
    workflowId: string,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowView> {
    try {
      const { data } = await apiClient.get<BackendWorkflowView>(
        `/workflows/${encodeURIComponent(workflowId)}`,
        {
          headers: buildHeaders(options),
        },
      );
      return assertPaymentNotAuthorized(data);
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 6. GET /workflows/{workflow_id}/report */
  async getWorkflowReport(
    workflowId: string,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowView> {
    try {
      const { data } = await apiClient.get<BackendWorkflowView>(
        `/workflows/${encodeURIComponent(workflowId)}/report`,
        {
          headers: buildHeaders(options),
        },
      );
      return assertPaymentNotAuthorized(data);
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 7. GET /approvals (returns plain array of held & pending_approval workflows) */
  async getPendingApprovals(
    params?: BackendApprovalsQueryParams,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowView[]> {
    try {
      const { data } = await apiClient.get<BackendWorkflowView[]>(
        '/approvals',
        {
          params: {
            limit: params?.limit ?? 50,
            offset: params?.offset ?? 0,
          },
          headers: buildHeaders(options),
        },
      );
      return data.map(assertPaymentNotAuthorized);
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  /** 8. POST /approvals/{workflow_id} (approval never implies payment_authorized) */
  async submitApprovalDecision(
    workflowId: string,
    payload: BackendApprovalRequest,
    options?: BackendRequestOptions,
  ): Promise<BackendWorkflowView> {
    try {
      const body: BackendApprovalRequest = {
        decision: payload.decision,
        reason: payload.reason.trim(),
        reviewer: payload.reviewer.trim(),
      };
      const { data } = await apiClient.post<BackendWorkflowView>(
        `/approvals/${encodeURIComponent(workflowId)}`,
        body,
        {
          headers: buildHeaders(options),
        },
      );
      return assertPaymentNotAuthorized(data);
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },
};
