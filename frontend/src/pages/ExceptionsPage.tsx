import { CheckSquare, FileText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ExceptionAnalyticsCharts } from '../components/exceptions/ExceptionAnalyticsCharts';
import { ExceptionInvestigationModal } from '../components/exceptions/ExceptionInvestigationModal';
import {
  ExceptionsTable,
  type ExceptionFilterValues,
  type ExceptionSortField,
} from '../components/exceptions/ExceptionsTable';
import { ExceptionSummaryCards } from '../components/exceptions/ExceptionSummaryCards';
import type { AppOutletContext } from '../components/layout/AppLayout';
import { Button } from '../components/ui/Button';
import { useAudit } from '../context/useAudit';
import {
  MOCK_EXCEPTIONS,
  MONTHLY_EXCEPTION_TRENDS,
} from '../data/mockExceptionsData';
import { financeService } from '../services/financeService';
import type {
  ExceptionRecord,
  ExceptionResolutionStatus,
  ExceptionSeverity,
  MonthlyExceptionTrendPoint,
} from '../types/finance';

const INITIAL_FILTERS: ExceptionFilterValues = {
  query: '',
  category: 'All',
  severity: 'All',
  status: 'All',
  sortBy: 'detectionDate',
  sortDirection: 'desc',
};

const SEVERITY_RANK: Record<ExceptionSeverity, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function ExceptionsPage() {
  const navigate = useNavigate();
  const { globalSearchQuery, setGlobalSearchQuery } =
    useOutletContext<AppOutletContext>();
  const { recordAuditEvent } = useAudit();

  const [exceptions, setExceptions] =
    useState<ExceptionRecord[]>(MOCK_EXCEPTIONS);
  const [trends, setTrends] = useState<MonthlyExceptionTrendPoint[]>(
    MONTHLY_EXCEPTION_TRENDS,
  );
  const [filters, setFilters] =
    useState<ExceptionFilterValues>(INITIAL_FILTERS);
  const [selectedExceptionId, setSelectedExceptionId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      financeService.getExceptions(),
      financeService.getMonthlyExceptionTrends(),
    ]).then(([loadedExceptions, loadedTrends]) => {
      if (active) {
        setExceptions(loadedExceptions);
        setTrends(loadedTrends);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedException = useMemo(
    () => exceptions.find((item) => item.id === selectedExceptionId) ?? null,
    [exceptions, selectedExceptionId],
  );

  const filteredAndSortedExceptions = useMemo(() => {
    const localQuery = filters.query.trim().toLowerCase();
    const globalQuery = globalSearchQuery.trim().toLowerCase();

    const filtered = exceptions.filter((exc) => {
      if (
        localQuery &&
        !exc.id.toLowerCase().includes(localQuery) &&
        !exc.invoiceId.toLowerCase().includes(localQuery) &&
        !exc.vendorName.toLowerCase().includes(localQuery)
      ) {
        return false;
      }
      if (
        globalQuery &&
        !exc.id.toLowerCase().includes(globalQuery) &&
        !exc.invoiceId.toLowerCase().includes(globalQuery) &&
        !exc.vendorName.toLowerCase().includes(globalQuery)
      ) {
        return false;
      }
      if (filters.category !== 'All' && exc.category !== filters.category) {
        return false;
      }
      if (filters.severity !== 'All' && exc.severity !== filters.severity) {
        return false;
      }
      if (
        filters.status !== 'All' &&
        exc.resolutionStatus !== filters.status
      ) {
        return false;
      }
      return true;
    });

    const direction = filters.sortDirection === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (filters.sortBy === 'financialImpact') {
        return (a.financialImpact - b.financialImpact) * direction;
      }
      if (filters.sortBy === 'severity') {
        return (
          (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) * direction
        );
      }
      if (filters.sortBy === 'id') {
        return a.id.localeCompare(b.id) * direction;
      }
      return a.detectionDate.localeCompare(b.detectionDate) * direction;
    });
  }, [exceptions, filters, globalSearchQuery]);

  const handleFilterChange = <K extends keyof ExceptionFilterValues>(
    key: K,
    value: ExceptionFilterValues[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleSortColumn = (field: ExceptionSortField) => {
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
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    if (globalSearchQuery) {
      setGlobalSearchQuery('');
    }
  };

  const handleStatusChange = (
    exceptionId: string,
    newStatus: ExceptionResolutionStatus,
    note?: string,
  ) => {
    const target = exceptions.find((exc) => exc.id === exceptionId);
    const actionLabel =
      newStatus === 'Under Review'
        ? 'Marked as Under Review'
        : newStatus === 'Resolved'
          ? 'Resolved Exception'
          : newStatus === 'Rejected'
            ? 'Rejected Exception'
            : 'Reopened Exception';

    setExceptions((prev) =>
      prev.map((exc) => {
        if (exc.id !== exceptionId) {
          return exc;
        }
        return {
          ...exc,
          resolutionStatus: newStatus,
          investigationHistory: [
            ...exc.investigationHistory,
            {
              id: `hist-${crypto.randomUUID()}`,
              timestamp: new Date().toISOString(),
              actor: 'Vrithika Sri · Finance Controller',
              action: actionLabel,
              note,
              statusAfter: newStatus,
            },
          ],
        };
      }),
    );

    if (target) {
      recordAuditEvent({
        eventType:
          newStatus === 'Resolved'
            ? 'EXCEPTION_RESOLVED'
            : newStatus === 'Rejected'
              ? 'EXCEPTION_REJECTED'
              : 'EXCEPTION_STATUS_CHANGED',
        module: 'Exception Management',
        action:
          newStatus === 'Resolved'
            ? 'Resolved'
            : newStatus === 'Rejected'
              ? 'Rejected'
              : 'Updated',
        description: `${actionLabel} for ${target.id} (${target.category} on ${target.invoiceId}).`,
        actorId: 'USR-FIN-002',
        actorName: 'Vrithika Sri',
        actorRole: 'Finance Controller',
        actorType: 'User',
        entityType: 'Exception',
        entityId: target.id,
        invoiceId: target.invoiceId,
        exceptionId: target.id,
        previousValue: { resolutionStatus: target.resolutionStatus },
        newValue: { resolutionStatus: newStatus },
        severity: target.severity,
        status: 'Success',
        source: 'Phase 3 · Exception Investigation Modal',
        reason: note ?? actionLabel,
      });
    }
  };

  const handleAddNote = (exceptionId: string, note: string) => {
    const target = exceptions.find((exc) => exc.id === exceptionId);
    setExceptions((prev) =>
      prev.map((exc) => {
        if (exc.id !== exceptionId) {
          return exc;
        }
        return {
          ...exc,
          investigationHistory: [
            ...exc.investigationHistory,
            {
              id: `hist-${crypto.randomUUID()}`,
              timestamp: new Date().toISOString(),
              actor: 'Vrithika Sri · Finance Controller',
              action: 'Added Investigation Note',
              note,
              statusAfter: exc.resolutionStatus,
            },
          ],
        };
      }),
    );

    if (target) {
      recordAuditEvent({
        eventType: 'EXCEPTION_NOTE_ADDED',
        module: 'Exception Management',
        action: 'Updated',
        description: `Added investigation note on exception ${target.id} (${target.invoiceId}).`,
        actorId: 'USR-FIN-002',
        actorName: 'Vrithika Sri',
        actorRole: 'Finance Controller',
        actorType: 'User',
        entityType: 'Exception',
        entityId: target.id,
        invoiceId: target.invoiceId,
        exceptionId: target.id,
        previousValue: { resolutionStatus: target.resolutionStatus },
        newValue: { resolutionStatus: target.resolutionStatus, noteAdded: true },
        severity: 'Informational',
        status: 'Success',
        source: 'Phase 3 · Exception Investigation Notes',
        reason: note,
      });
    }
  };

  const handleInvestigateException = (exc: ExceptionRecord) => {
    setSelectedExceptionId(exc.id);
    recordAuditEvent({
      eventType: 'EXCEPTION_INVESTIGATION_OPENED',
      module: 'Exception Management',
      action: 'Login / Access',
      description: `Opened investigation panel for ${exc.id} (${exc.category} on ${exc.invoiceId}).`,
      actorId: 'USR-FIN-002',
      actorName: 'Vrithika Sri',
      actorRole: 'Finance Controller',
      actorType: 'User',
      entityType: 'Exception',
      entityId: exc.id,
      invoiceId: exc.invoiceId,
      exceptionId: exc.id,
      severity: 'Informational',
      status: 'Success',
      source: 'Phase 3 · Exception Queue',
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Exception & Variance Workspace · Sample Data
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Exception Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Investigate invoice variances, GST discrepancies, missing references,
            and policy flags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            icon={<FileText className="h-4 w-4 text-blue-600" />}
            onClick={() => navigate('/invoices')}
          >
            Invoice Ledger
          </Button>
          <Button
            variant="primary"
            icon={<CheckSquare className="h-4 w-4" />}
            onClick={() => navigate('/approvals')}
          >
            Approval Queue
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <ExceptionSummaryCards exceptions={exceptions} />

      {/* Visual Analytics Section */}
      <ExceptionAnalyticsCharts exceptions={exceptions} trends={trends} />

      {/* Searchable, Filterable & Sortable Exception Table */}
      <ExceptionsTable
        exceptions={filteredAndSortedExceptions}
        totalCount={exceptions.length}
        filters={filters}
        globalSearchQuery={globalSearchQuery}
        onFilterChange={handleFilterChange}
        onToggleSortColumn={handleToggleSortColumn}
        onClearFilters={handleClearFilters}
        onInvestigate={handleInvestigateException}
      />

      {/* Exception Investigation Modal */}
      {selectedException ? (
        <ExceptionInvestigationModal
          key={selectedException.id}
          exception={selectedException}
          onClose={() => setSelectedExceptionId(null)}
          onStatusChange={handleStatusChange}
          onAddNote={handleAddNote}
        />
      ) : null}
    </div>
  );
}
