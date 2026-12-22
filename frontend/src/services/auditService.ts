import {
  AUDIT_ACCESS_POLICIES,
  AUDIT_ACTIONS,
  AUDIT_MODULES,
  AUDIT_SEVERITIES,
  SEEDED_AUDIT_EVENTS,
} from '../data/mockAuditData';
import type {
  AuditAccessRole,
  AuditEvent,
  AuditModule,
  AuditSummaryMetrics,
  AuditTrendPoint,
  CreateAuditEventInput,
} from '../types/finance';

export const AUDIT_REFERENCE_TODAY = '2026-12-01';

function getLocalDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

let auditEventStore: AuditEvent[] = [...SEEDED_AUDIT_EVENTS];
let sequenceCounter = 2001;

function nextAuditEventId(): string {
  const num = sequenceCounter;
  sequenceCounter += 1;
  return `AUD-2026-${num}`;
}

function escapeCsvCell(value: string): string {
  const escaped = value.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function formatAuditValueForExport(
  value: AuditEvent['previousValue'],
): string {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  return JSON.stringify(value);
}

/**
 * Centralized audit service managing the client-side audit ledger.
 * Note: Client-side state is a prototype simulation, not tamper-proof logging.
 */
export const auditService = {
  getAuditEvents(): AuditEvent[] {
    return [...auditEventStore].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp),
    );
  },

  getAuditEventsByModule(module: AuditModule): AuditEvent[] {
    return this.getAuditEvents().filter((event) => event.module === module);
  },

  getAuditEventsByEntity(entityId: string): AuditEvent[] {
    return this.getAuditEvents().filter(
      (event) =>
        event.entityId === entityId ||
        event.invoiceId === entityId ||
        event.exceptionId === entityId ||
        event.fraudAlertId === entityId ||
        event.approvalId === entityId,
    );
  },

  getAuditEventsByActor(actorId: string): AuditEvent[] {
    return this.getAuditEvents().filter((event) => event.actorId === actorId);
  },

  createAuditEvent(input: CreateAuditEventInput): AuditEvent {
    const newEvent: AuditEvent = {
      id: nextAuditEventId(),
      eventType: input.eventType,
      module: input.module,
      action: input.action,
      description: input.description,
      actorId: input.actorId ?? 'USR-SIM-001',
      actorName: input.actorName,
      actorRole: input.actorRole,
      actorType: input.actorType,
      entityType: input.entityType,
      entityId: input.entityId,
      invoiceId: input.invoiceId,
      exceptionId: input.exceptionId,
      fraudAlertId: input.fraudAlertId,
      approvalId: input.approvalId,
      previousValue: input.previousValue,
      newValue: input.newValue,
      severity: input.severity,
      status: input.status,
      timestamp: input.timestamp ?? new Date().toISOString(),
      ipAddress:
        input.actorType === 'User'
          ? '10.24.18.42 (Simulated)'
          : '10.24.0.10 (Internal)',
      source: input.source,
      origin: 'Live Session',
      reason: input.reason,
      metadata: input.metadata,
    };

    auditEventStore = [newEvent, ...auditEventStore];
    return newEvent;
  },

  filterEventsByRole(
    events: AuditEvent[],
    role: AuditAccessRole,
  ): AuditEvent[] {
    const policy = AUDIT_ACCESS_POLICIES[role];
    return events.filter((event) =>
      policy.allowedModules.includes(event.module),
    );
  },

  getAuditSummary(
    events: AuditEvent[],
    todayDate: string = AUDIT_REFERENCE_TODAY,
  ): AuditSummaryMetrics {
    let userActions = 0;
    let systemEvents = 0;
    let aiAgentEvents = 0;
    let criticalEvents = 0;
    let failedActions = 0;
    let todayActivities = 0;

    const currentLocalDate = getLocalDateKey(new Date());

    events.forEach((event) => {
      if (event.actorType === 'User') {
        userActions += 1;
      } else {
        systemEvents += 1;
        if (event.actorType === 'AI Agent') {
          aiAgentEvents += 1;
        }
      }

      if (event.severity === 'Critical') {
        criticalEvents += 1;
      }
      if (event.status === 'Failed') {
        failedActions += 1;
      }

      const eventDay = getLocalDateKey(event.timestamp);
      if (eventDay === todayDate || eventDay === currentLocalDate) {
        todayActivities += 1;
      }
    });

    return {
      totalEvents: events.length,
      userActions,
      systemEvents,
      aiAgentEvents,
      criticalEvents,
      failedActions,
      todayActivities,
    };
  },

  getAuditTrends(
    events: AuditEvent[],
    granularity: 'daily' | 'weekly',
  ): AuditTrendPoint[] {
    const bucketMap = new Map<string, AuditTrendPoint>();

    const sorted = [...events].sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp),
    );

    sorted.forEach((event) => {
      const dateStr = event.timestamp.slice(0, 10);
      const parsed = new Date(`${dateStr}T00:00:00`);
      let key = dateStr;
      let label = dateStr;

      if (!Number.isNaN(parsed.getTime())) {
        if (granularity === 'daily') {
          key = dateStr;
          label = new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
          }).format(parsed);
        } else {
          // Group by week starting Monday
          const day = parsed.getDay();
          const diffToMonday = day === 0 ? -6 : 1 - day;
          const monday = new Date(parsed);
          monday.setDate(parsed.getDate() + diffToMonday);
          key = monday.toISOString().slice(0, 10);
          label = `Wk ${new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
          }).format(monday)}`;
        }
      }

      const existing = bucketMap.get(key) ?? {
        label,
        total: 0,
        userActions: 0,
        systemEvents: 0,
        critical: 0,
      };

      existing.total += 1;
      if (event.actorType === 'User') {
        existing.userActions += 1;
      } else {
        existing.systemEvents += 1;
      }
      if (event.severity === 'Critical') {
        existing.critical += 1;
      }

      bucketMap.set(key, existing);
    });

    return Array.from(bucketMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, point]) => point);
  },

  getModuleDistribution(events: AuditEvent[]) {
    return AUDIT_MODULES.map((module) => ({
      module,
      count: events.filter((event) => event.module === module).length,
    }));
  },

  getActionDistribution(events: AuditEvent[]) {
    return AUDIT_ACTIONS.map((action) => ({
      action,
      count: events.filter((event) => event.action === action).length,
    }));
  },

  getSeverityDistribution(events: AuditEvent[]) {
    return AUDIT_SEVERITIES.map((severity) => ({
      severity,
      count: events.filter((event) => event.severity === severity).length,
    }));
  },

  exportAuditEvents(events: AuditEvent[]): { ok: boolean; fileName: string } {
    return this.exportAuditEventsCsv(events);
  },

  exportAuditEventsCsv(events: AuditEvent[]): { ok: boolean; fileName: string } {
    const headers = [
      'Event ID',
      'Timestamp',
      'Actor',
      'Role',
      'Actor Type',
      'Module',
      'Action',
      'Entity Type',
      'Entity ID',
      'Invoice ID',
      'Severity',
      'Status',
      'Description',
      'Previous Value',
      'New Value',
      'Reason',
    ];

    const rows = events.map((event) => [
      event.id,
      event.timestamp,
      event.actorName,
      event.actorRole,
      event.actorType,
      event.module,
      event.action,
      event.entityType,
      event.entityId,
      event.invoiceId ?? '',
      event.severity,
      event.status,
      event.description,
      formatAuditValueForExport(event.previousValue),
      formatAuditValueForExport(event.newValue),
      event.reason ?? '',
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\n');

    const fileName = `finsentinel-simulated-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return { ok: true, fileName };
  },

  exportAuditEventsJson(events: AuditEvent[]): { ok: boolean; fileName: string } {
    const payload = {
      reportType: 'FinSentinel AI Simulated Frontend Audit Trail',
      exportedAt: new Date().toISOString(),
      recordCount: events.length,
      note: 'Client-side simulated audit records; not tamper-proof production logging.',
      events,
    };

    const fileName = `finsentinel-simulated-audit-trail-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return { ok: true, fileName };
  },
};

export function recordAuditEvent(input: CreateAuditEventInput): AuditEvent {
  return auditService.createAuditEvent(input);
}
