import { AlertTriangle, CheckSquare } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import type { AppOutletContext } from '../components/layout/AppLayout';
import { DuplicateDetectionTable } from '../components/risk/DuplicateDetectionTable';
import {
  FraudAlertsTable,
  type FraudAlertFilterValues,
  type FraudAlertSortField,
} from '../components/risk/FraudAlertsTable';
import { FraudInvestigationModal } from '../components/risk/FraudInvestigationModal';
import { GSTINValidationTable } from '../components/risk/GSTINValidationTable';
import { RiskAnalyticsCharts } from '../components/risk/RiskAnalyticsCharts';
import { RiskScoreBreakdown } from '../components/risk/RiskScoreBreakdown';
import { RiskSummaryCards } from '../components/risk/RiskSummaryCards';
import { TransactionAnomalyTable } from '../components/risk/TransactionAnomalyTable';
import { VendorRiskTable } from '../components/risk/VendorRiskTable';
import { Button } from '../components/ui/Button';
import { useAudit } from '../context/useAudit';
import {
  INVOICE_RISK_INPUTS,
  MOCK_DUPLICATE_DETECTIONS,
  MOCK_FRAUD_ALERTS,
  MOCK_GSTIN_VALIDATIONS,
  MOCK_TRANSACTION_ANOMALIES,
  MOCK_VENDOR_RISK_PROFILES,
  MONTHLY_RISK_TRENDS,
} from '../data/mockRiskData';
import {
  evaluateInvoiceRisk,
  financeService,
} from '../services/financeService';
import type {
  DuplicateDetectionRecord,
  FraudAlertRecord,
  FraudAlertStatus,
  FraudRiskTier,
  GstinValidationRecord,
  InvoiceRiskAssessment,
  MonthlyRiskTrendPoint,
  TransactionAnomalyRecord,
  VendorRiskProfile,
} from '../types/finance';

type RiskModuleTab =
  | 'all'
  | 'alerts'
  | 'scoring'
  | 'duplicates'
  | 'vendors'
  | 'gstin-anomalies';

const INITIAL_ALERT_FILTERS: FraudAlertFilterValues = {
  query: '',
  category: 'All',
  severity: 'All',
  status: 'All',
  sortBy: 'detectionDate',
  sortDirection: 'desc',
};

const TIER_RANK: Record<FraudRiskTier, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function FraudRiskPage() {
  const navigate = useNavigate();
  const { globalSearchQuery, setGlobalSearchQuery } =
    useOutletContext<AppOutletContext>();
  const { recordAuditEvent } = useAudit();

  const [activeTab, setActiveTab] = useState<RiskModuleTab>('all');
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
  const [alerts, setAlerts] = useState<FraudAlertRecord[]>(MOCK_FRAUD_ALERTS);
  const [trends, setTrends] = useState<MonthlyRiskTrendPoint[]>(
    MONTHLY_RISK_TRENDS,
  );
  const [alertFilters, setAlertFilters] = useState<FraudAlertFilterValues>(
    INITIAL_ALERT_FILTERS,
  );
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      financeService.getInvoiceRiskAssessments(),
      financeService.getDuplicateDetections(),
      financeService.getVendorRiskProfiles(),
      financeService.getGstinValidations(),
      financeService.getTransactionAnomalies(),
      financeService.getFraudAlerts(),
      financeService.getMonthlyRiskTrends(),
    ]).then(
      ([
        loadedAssessments,
        loadedDuplicates,
        loadedVendors,
        loadedGstin,
        loadedAnomalies,
        loadedAlerts,
        loadedTrends,
      ]) => {
        if (!active) {
          return;
        }
        setAssessments(loadedAssessments);
        setDuplicates(loadedDuplicates);
        setVendors(loadedVendors);
        setGstinRecords(loadedGstin);
        setAnomalies(loadedAnomalies);
        setAlerts(loadedAlerts);
        setTrends(loadedTrends);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const selectedAlert = useMemo(
    () => alerts.find((item) => item.id === selectedAlertId) ?? null,
    [alerts, selectedAlertId],
  );

  const selectedAssessment = useMemo(() => {
    if (!selectedAlert) {
      return null;
    }
    return (
      assessments.find((item) => item.invoiceId === selectedAlert.invoiceId) ??
      null
    );
  }, [assessments, selectedAlert]);

  const filteredAlerts = useMemo(() => {
    const localQuery = alertFilters.query.trim().toLowerCase();
    const globalQuery = globalSearchQuery.trim().toLowerCase();

    const filtered = alerts.filter((alert) => {
      if (
        localQuery &&
        !alert.id.toLowerCase().includes(localQuery) &&
        !alert.invoiceId.toLowerCase().includes(localQuery) &&
        !alert.vendorName.toLowerCase().includes(localQuery)
      ) {
        return false;
      }
      if (
        globalQuery &&
        !alert.id.toLowerCase().includes(globalQuery) &&
        !alert.invoiceId.toLowerCase().includes(globalQuery) &&
        !alert.vendorName.toLowerCase().includes(globalQuery)
      ) {
        return false;
      }
      if (
        alertFilters.category !== 'All' &&
        alert.category !== alertFilters.category
      ) {
        return false;
      }
      if (
        alertFilters.severity !== 'All' &&
        alert.severity !== alertFilters.severity
      ) {
        return false;
      }
      if (
        alertFilters.status !== 'All' &&
        alert.status !== alertFilters.status
      ) {
        return false;
      }
      return true;
    });

    const dir = alertFilters.sortDirection === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (alertFilters.sortBy === 'riskScore') {
        return (a.riskScore - b.riskScore) * dir;
      }
      if (alertFilters.sortBy === 'severity') {
        return (TIER_RANK[a.severity] - TIER_RANK[b.severity]) * dir;
      }
      if (alertFilters.sortBy === 'id') {
        return a.id.localeCompare(b.id) * dir;
      }
      return a.detectionDate.localeCompare(b.detectionDate) * dir;
    });
  }, [alerts, alertFilters, globalSearchQuery]);

  const handleAlertFilterChange = <K extends keyof FraudAlertFilterValues>(
    key: K,
    value: FraudAlertFilterValues[K],
  ) => {
    setAlertFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleSortColumn = (field: FraudAlertSortField) => {
    setAlertFilters((prev) => {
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

  const handleClearAlertFilters = () => {
    setAlertFilters(INITIAL_ALERT_FILTERS);
    if (globalSearchQuery) {
      setGlobalSearchQuery('');
    }
  };

  const handleAlertStatusChange = (
    alertId: string,
    newStatus: FraudAlertStatus,
    note?: string,
  ) => {
    const target = alerts.find((item) => item.id === alertId);
    const actionLabel =
      newStatus === 'Investigating'
        ? 'Marked Investigating'
        : newStatus === 'Escalated'
          ? 'Escalated for Approval'
          : newStatus === 'Resolved'
            ? 'Marked as Resolved'
            : 'Reopened Alert';

    setAlerts((prev) =>
      prev.map((item) => {
        if (item.id !== alertId) {
          return item;
        }
        return {
          ...item,
          status: newStatus,
          investigationHistory: [
            ...item.investigationHistory,
            {
              id: `fhist-${crypto.randomUUID()}`,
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
          newStatus === 'Escalated'
            ? 'FRAUD_ALERT_ESCALATED'
            : newStatus === 'Resolved'
              ? 'FRAUD_ALERT_RESOLVED'
              : 'FRAUD_ALERT_UPDATED',
        module: 'Fraud & Risk Detection',
        action:
          newStatus === 'Escalated'
            ? 'Escalated'
            : newStatus === 'Resolved'
              ? 'Resolved'
              : 'Updated',
        description: `${actionLabel} on fraud alert ${target.id} (${target.category}, ${target.invoiceId}).`,
        actorId: 'USR-FIN-002',
        actorName: 'Vrithika Sri',
        actorRole: 'Finance Controller',
        actorType: 'User',
        entityType: 'Fraud Alert',
        entityId: target.id,
        invoiceId: target.invoiceId,
        fraudAlertId: target.id,
        previousValue: { status: target.status, riskScore: target.riskScore },
        newValue: { status: newStatus, riskScore: target.riskScore },
        severity: target.severity,
        status: 'Success',
        source: 'Phase 4 · Fraud Investigation Modal',
        reason: note ?? actionLabel,
      });
    }
  };

  const handleAddAlertNote = (alertId: string, note: string) => {
    const target = alerts.find((item) => item.id === alertId);
    setAlerts((prev) =>
      prev.map((item) => {
        if (item.id !== alertId) {
          return item;
        }
        return {
          ...item,
          investigationHistory: [
            ...item.investigationHistory,
            {
              id: `fhist-${crypto.randomUUID()}`,
              timestamp: new Date().toISOString(),
              actor: 'Vrithika Sri · Finance Controller',
              action: 'Added Investigation Note',
              note,
              statusAfter: item.status,
            },
          ],
        };
      }),
    );

    if (target) {
      recordAuditEvent({
        eventType: 'FRAUD_ALERT_NOTE_ADDED',
        module: 'Fraud & Risk Detection',
        action: 'Updated',
        description: `Added fraud investigation note on ${target.id} (${target.invoiceId}).`,
        actorId: 'USR-FIN-002',
        actorName: 'Vrithika Sri',
        actorRole: 'Finance Controller',
        actorType: 'User',
        entityType: 'Fraud Alert',
        entityId: target.id,
        invoiceId: target.invoiceId,
        fraudAlertId: target.id,
        previousValue: { status: target.status },
        newValue: { status: target.status, noteAdded: true },
        severity: 'Informational',
        status: 'Success',
        source: 'Phase 4 · Fraud Investigation Notes',
        reason: note,
      });
    }
  };

  const handleInspectFraudAlert = (alertId: string) => {
    setSelectedAlertId(alertId);
    const target = alerts.find((item) => item.id === alertId);
    if (target) {
      recordAuditEvent({
        eventType: 'FRAUD_ALERT_INVESTIGATION_OPENED',
        module: 'Fraud & Risk Detection',
        action: 'Login / Access',
        description: `Opened fraud alert ${target.id} (${target.category} · ${target.invoiceId}) for review.`,
        actorId: 'USR-FIN-002',
        actorName: 'Vrithika Sri',
        actorRole: 'Finance Controller',
        actorType: 'User',
        entityType: 'Fraud Alert',
        entityId: target.id,
        invoiceId: target.invoiceId,
        fraudAlertId: target.id,
        severity: 'Informational',
        status: 'Success',
        source: 'Phase 4 · Fraud & Risk Queue',
      });
    }
  };

  const tabs: { id: RiskModuleTab; label: string; count?: number }[] = [
    { id: 'all', label: 'All Risk Modules' },
    { id: 'alerts', label: 'Fraud Alerts', count: alerts.length },
    { id: 'scoring', label: 'Scoring Engine', count: assessments.length },
    { id: 'duplicates', label: 'Duplicates', count: duplicates.length },
    { id: 'vendors', label: 'Vendor Risk', count: vendors.length },
    {
      id: 'gstin-anomalies',
      label: 'GSTIN & Anomalies',
      count: gstinRecords.length + anomalies.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Fraud & Risk Intelligence · Deterministic Rule Simulation
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Fraud & Risk Detection
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Rule-based risk scoring, duplicate invoice screening, vendor master
            analysis, and local GSTIN format checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
            onClick={() => navigate('/exceptions')}
          >
            View Exceptions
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

      {/* Dynamic Risk Summary Cards */}
      <RiskSummaryCards
        assessments={assessments}
        vendors={vendors}
        alerts={alerts}
      />

      {/* Module View Switcher */}
      <div
        role="tablist"
        aria-label="Fraud and risk intelligence sections"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#101828] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Risk Analytics Charts */}
      {activeTab === 'all' ? (
        <RiskAnalyticsCharts
          assessments={assessments}
          alerts={alerts}
          trends={trends}
          vendors={vendors}
        />
      ) : null}

      {/* Fraud Alerts Queue */}
      {activeTab === 'all' || activeTab === 'alerts' ? (
        <FraudAlertsTable
          alerts={filteredAlerts}
          totalCount={alerts.length}
          filters={alertFilters}
          globalSearchQuery={globalSearchQuery}
          onFilterChange={handleAlertFilterChange}
          onToggleSortColumn={handleToggleSortColumn}
          onClearFilters={handleClearAlertFilters}
          onInspectAlert={(alert) => handleInspectFraudAlert(alert.id)}
        />
      ) : null}

      {/* Rule-Based Risk Scoring Engine */}
      {activeTab === 'all' || activeTab === 'scoring' ? (
        <RiskScoreBreakdown assessments={assessments} />
      ) : null}

      {/* Duplicate Invoice Detection */}
      {activeTab === 'all' || activeTab === 'duplicates' ? (
        <DuplicateDetectionTable
          duplicates={duplicates}
          onInvestigateAlert={handleInspectFraudAlert}
        />
      ) : null}

      {/* Vendor Risk Analysis */}
      {activeTab === 'all' || activeTab === 'vendors' ? (
        <VendorRiskTable vendors={vendors} />
      ) : null}

      {/* GSTIN Validation & Transaction Anomaly Monitoring */}
      {activeTab === 'all' || activeTab === 'gstin-anomalies' ? (
        <div className="space-y-6">
          <GSTINValidationTable records={gstinRecords} />
          <TransactionAnomalyTable anomalies={anomalies} />
        </div>
      ) : null}

      {/* Fraud Investigation Modal */}
      {selectedAlert ? (
        <FraudInvestigationModal
          key={selectedAlert.id}
          alert={selectedAlert}
          assessment={selectedAssessment}
          onClose={() => setSelectedAlertId(null)}
          onStatusChange={handleAlertStatusChange}
          onAddNote={handleAddAlertNote}
          onJumpToVendorSection={() => setActiveTab('vendors')}
        />
      ) : null}
    </div>
  );
}
