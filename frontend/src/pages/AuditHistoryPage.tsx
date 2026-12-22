import { History } from 'lucide-react';
import { ModulePlaceholderPage } from './ModulePlaceholderPage';

export function AuditHistoryPage() {
  return (
    <ModulePlaceholderPage
      title="Audit History & Compliance Log"
      subtitle="Immutable timeline of invoice validations, exception overrides, and controller approvals."
      moduleTag="SOX & Internal Audit"
      icon={<History className="h-5 w-5" />}
      capabilities={[
        {
          title: 'Decision Provenance Trail',
          description:
            'Timestamped record of every approval, rejection, and tolerance override.',
        },
        {
          title: 'Exportable Audit Bundles',
          description:
            'Generate structured CSV/PDF compliance logs for external auditors.',
        },
        {
          title: 'Policy Version Snapshots',
          description:
            'Verify which threshold rules were active at the time of each invoice decision.',
        },
      ]}
    />
  );
}
