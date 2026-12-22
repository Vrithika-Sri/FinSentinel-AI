import { Settings } from 'lucide-react';
import { ModulePlaceholderPage } from './ModulePlaceholderPage';

export function SettingsPage() {
  return (
    <ModulePlaceholderPage
      title="Workspace & Policy Settings"
      subtitle="Configure approval thresholds, ERP connectors, and notification preferences."
      moduleTag="Organization Configuration"
      icon={<Settings className="h-5 w-5" />}
      capabilities={[
        {
          title: 'Tolerance Thresholds',
          description:
            'Define acceptable PO/GRN variance percentages and automatic escalation caps.',
        },
        {
          title: 'Role-Based Access Control',
          description:
            'Manage Finance Controller, AP Analyst, and Auditor permissions.',
        },
        {
          title: 'API & Webhook Readiness',
          description:
            'Configure FastAPI base URLs and ERP integration endpoints when deployed.',
        },
      ]}
    />
  );
}
