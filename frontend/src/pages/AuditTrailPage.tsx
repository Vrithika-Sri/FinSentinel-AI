import { CheckCircle2, Info, ShieldCheck, UserCog, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AuditAnalytics } from '../components/audit/AuditAnalytics';
import { AuditDashboard } from '../components/audit/AuditDashboard';
import { AuditEventDetailModal } from '../components/audit/AuditEventDetailModal';
import {
  AuditEventTable,
  type AuditFilterValues,
  type AuditSortField,
} from '../components/audit/AuditEventTable';
import type { AppOutletContext } from '../components/layout/AppLayout';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAudit } from '../context/useAudit';
import { AUDIT_ACCESS_POLICIES } from '../data/mockAuditData';
import { auditService } from '../services/auditService';
import type {
  AuditAccessRole,
  AuditEvent,
  AuditSeverity,
} from '../types/finance';

const INITIAL_FILTERS: AuditFilterValues = {
  query: '',
  module: 'All',
  actorType: 'All',
  severity: 'All',
  status: 'All',
  startDate: '',
  endDate: '',
  sortBy: 'timestamp',
  sortDirection: 'desc',
};

const SEVERITY_RANK: Record<AuditSeverity, number> = {
  Critical: 5,
  High: 4,
  Medium: 3,
  Low: 2,
  Informational: 1,
};

export function AuditTrailPage() {
  const { globalSearchQuery, setGlobalSearchQuery } =
    useOutletContext<AppOutletContext>();
  const { auditEvents, recordAuditEvent } = useAudit();

  const [accessRole, setAccessRole] = useState<AuditAccessRole>(
    'Finance Administrator',
  );
  const [filters, setFilters] = useState<AuditFilterValues>(INITIAL_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const visibleByRole = useMemo(
    () => auditService.filterEventsByRole(auditEvents, accessRole),
    [auditEvents, accessRole],
  );

  const filteredAndSortedEvents = useMemo(() => {
    const localQuery = filters.query.trim().toLowerCase();
    const globalQuery = globalSearchQuery.trim().toLowerCase();

    const filtered = visibleByRole.filter((event) => {
      const matchesQuery = (q: string) =>
        event.id.toLowerCase().includes(q) ||
        event.actorName.toLowerCase().includes(q) ||
        event.actorRole.toLowerCase().includes(q) ||
        (event.invoiceId?.toLowerCase().includes(q) ?? false) ||
        event.entityId.toLowerCase().includes(q) ||
        event.action.toLowerCase().includes(q) ||
        event.description.toLowerCase().includes(q);

      if (localQuery && !matchesQuery(localQuery)) {
        return false;
      }
      if (globalQuery && !matchesQuery(globalQuery)) {
        return false;
      }
      if (filters.module !== 'All' && event.module !== filters.module) {
        return false;
      }
      if (
        filters.actorType !== 'All' &&
        event.actorType !== filters.actorType
      ) {
        return false;
      }
      if (filters.severity !== 'All' && event.severity !== filters.severity) {
        return false;
      }
      if (filters.status !== 'All' && event.status !== filters.status) {
        return false;
      }

      const eventDay = event.timestamp.slice(0, 10);
      if (filters.startDate && eventDay < filters.startDate) {
        return false;
      }
      if (filters.endDate && eventDay > filters.endDate) {
        return false;
      }

      return true;
    });

    const dir = filters.sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (filters.sortBy === 'severity') {
        return (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) * dir;
      }
      if (filters.sortBy === 'actorName') {
        return a.actorName.localeCompare(b.actorName) * dir;
      }
      return a.timestamp.localeCompare(b.timestamp) * dir;
    });
  }, [visibleByRole, filters, globalSearchQuery]);

  const selectedEvent = useMemo(
    () => auditEvents.find((e) => e.id === selectedEventId) ?? null,
    [auditEvents, selectedEventId],
  );

  const handleFilterChange = <K extends keyof AuditFilterValues>(
    key: K,
    value: AuditFilterValues[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const handleToggleSortColumn = (field: AuditSortField) => {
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
        sortDirection: 'desc',
      };
    });
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setCurrentPage(1);
    if (globalSearchQuery) {
      setGlobalSearchQuery('');
    }
  };

  const handleRoleChange = (nextRole: AuditAccessRole) => {
    setAccessRole(nextRole);
    setCurrentPage(1);
  };

  const handleExportCsv = () => {
    const exportedCount = filteredAndSortedEvents.length;
    if (exportedCount === 0) {
      return;
    }
    const result = auditService.exportAuditEventsCsv(filteredAndSortedEvents);
    if (result.ok) {
      recordAuditEvent({
        eventType: 'AUDIT_TRAIL_EXPORTED_CSV',
        module: 'System Operations',
        action: 'Exported',
        description: `Exported ${exportedCount} filtered simulated audit events to ${result.fileName}.`,
        actorId: 'USR-ADM-001',
        actorName: 'Vrithika Sri',
        actorRole: accessRole,
        actorType: 'User',
        entityType: 'Audit Report',
        entityId: result.fileName,
        newValue: { format: 'CSV', recordCount: exportedCount },
        severity: 'Informational',
        status: 'Success',
        source: 'Phase 6 · Audit Trail Export',
      });
      setExportFeedback(
        `Exported ${exportedCount} filtered simulated audit events to ${result.fileName}.`,
      );
    }
  };

  const handleExportJson = () => {
    const exportedCount = filteredAndSortedEvents.length;
    if (exportedCount === 0) {
      return;
    }
    const result = auditService.exportAuditEventsJson(filteredAndSortedEvents);
    if (result.ok) {
      recordAuditEvent({
        eventType: 'AUDIT_TRAIL_EXPORTED_JSON',
        module: 'System Operations',
        action: 'Exported',
        description: `Exported ${exportedCount} filtered simulated audit events to ${result.fileName}.`,
        actorId: 'USR-ADM-001',
        actorName: 'Vrithika Sri',
        actorRole: accessRole,
        actorType: 'User',
        entityType: 'Audit Report',
        entityId: result.fileName,
        newValue: { format: 'JSON', recordCount: exportedCount },
        severity: 'Informational',
        status: 'Success',
        source: 'Phase 6 · Audit Trail Export',
      });
      setExportFeedback(
        `Exported ${exportedCount} filtered simulated audit events to ${result.fileName}.`,
      );
    }
  };

  const policy = AUDIT_ACCESS_POLICIES[accessRole];

  return (
    <div className="space-y-6">
      {/* Page Header + Demo Audit Access Simulator */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            Activity &amp; Compliance Monitoring · Phase 6
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Audit Trail &amp; Activity Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Centralized activity ledger tracking user decisions, exceptions,
            fraud alerts, and approvals across FinSentinel AI.
          </p>
        </div>

        {/* Demo Audit Access Simulator */}
        <Card className="p-3 sm:px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-600/15">
                <UserCog className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-900">
                    Demo Audit Access Simulator
                  </span>
                  <Badge variant="indigo">Simulated</Badge>
                </div>
                <p className="text-[11px] text-slate-500">
                  UI visibility filter only · not production auth
                </p>
              </div>
            </div>

            <select
              value={accessRole}
              onChange={(e) =>
                handleRoleChange(e.target.value as AuditAccessRole)
              }
              aria-label="Select simulated audit access role"
              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="Finance Administrator">
                Finance Administrator (All Events)
              </option>
              <option value="CFO / Senior Finance Approver">
                CFO / Senior Finance Approver
              </option>
              <option value="Finance Controller">Finance Controller</option>
              <option value="Department Manager">Department Manager</option>
              <option value="Accounts Payable User">
                Accounts Payable User
              </option>
            </select>
          </div>
        </Card>
      </div>

      {/* Simulated Visibility & Persistence Notice */}
      <Card className="px-4 py-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600" />
            <span>
              <strong className="text-slate-800">{accessRole}:</strong>{' '}
              {policy.description}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Simulated client-side audit store (not tamper-proof server logging)
            </span>
          </div>
        </div>
      </Card>

      {/* Export Feedback */}
      {exportFeedback ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {exportFeedback}
          </span>
          <button
            type="button"
            onClick={() => setExportFeedback(null)}
            aria-label="Dismiss export feedback"
            className="cursor-pointer rounded p-0.5 text-emerald-600 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* 6 Dynamic KPI Cards */}
      <AuditDashboard events={visibleByRole} />

      {/* 4 Audit Analytics Charts */}
      <AuditAnalytics events={visibleByRole} />

      {/* Centralized Audit Event Ledger Table */}
      <AuditEventTable
        filteredEvents={filteredAndSortedEvents}
        totalVisibleCount={visibleByRole.length}
        currentPage={currentPage}
        filters={filters}
        globalSearchQuery={globalSearchQuery}
        onPageChange={setCurrentPage}
        onFilterChange={handleFilterChange}
        onToggleSortColumn={handleToggleSortColumn}
        onClearFilters={handleClearFilters}
        onSelectEvent={(event: AuditEvent) => setSelectedEventId(event.id)}
        onExportCsv={handleExportCsv}
        onExportJson={handleExportJson}
      />

      {/* Event Detail Modal */}
      <AuditEventDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEventId(null)}
      />
    </div>
  );
}
