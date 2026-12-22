import {
  AlertTriangle,
  CheckSquare,
  Download,
  History,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAudit } from '../../context/useAudit';
import { MOCK_DASHBOARD_OVERVIEW } from '../../data/mockDashboardData';
import { Button } from '../ui/Button';

export function QuickActions() {
  const navigate = useNavigate();
  const { recordAuditEvent } = useAudit();

  const handleExportSummary = () => {
    const payload = {
      reportType: 'FinSentinel AI Executive Financial Overview Snapshot',
      exportedAt: new Date().toISOString(),
      note: 'Simulated frontend dashboard export.',
      kpis: MOCK_DASHBOARD_OVERVIEW.kpis,
    };
    const fileName = `finsentinel-executive-overview-${new Date().toISOString().slice(0, 10)}.json`;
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

    recordAuditEvent({
      eventType: 'DASHBOARD_REPORT_EXPORTED',
      module: 'System Operations',
      action: 'Exported',
      description:
        'Exported simulated Executive Financial Overview snapshot (JSON).',
      actorId: 'USR-FIN-002',
      actorName: 'Vrithika Sri',
      actorRole: 'Finance Controller',
      actorType: 'User',
      entityType: 'Dashboard Report',
      entityId: fileName,
      newValue: { format: 'JSON', kpiCount: MOCK_DASHBOARD_OVERVIEW.kpis.length },
      severity: 'Informational',
      status: 'Success',
      source: 'Phase 1 · Executive Overview Quick Actions',
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Button
        variant="primary"
        icon={<Upload className="h-4 w-4" />}
        onClick={() => navigate('/invoices?action=upload')}
      >
        Upload Invoice
      </Button>
      <Button
        variant="secondary"
        icon={<CheckSquare className="h-4 w-4 text-indigo-600" />}
        onClick={() => navigate('/approvals')}
      >
        Review Approvals
      </Button>
      <Button
        variant="secondary"
        icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
        onClick={() => navigate('/exceptions')}
      >
        View Exceptions
      </Button>
      <Button
        variant="secondary"
        icon={<History className="h-4 w-4 text-slate-600" />}
        onClick={() => navigate('/audit-trail')}
      >
        Audit Trail
      </Button>
      <Button
        variant="ghost"
        icon={<Download className="h-4 w-4 text-blue-600" />}
        onClick={handleExportSummary}
      >
        Export Report
      </Button>
    </div>
  );
}
