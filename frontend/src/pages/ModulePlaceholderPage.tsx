import { ArrowLeft, Layers } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

interface PlannedCapability {
  title: string;
  description: string;
}

interface ModulePlaceholderPageProps {
  title: string;
  subtitle: string;
  moduleTag: string;
  icon: ReactNode;
  capabilities: PlannedCapability[];
  extraSection?: ReactNode;
}

export function ModulePlaceholderPage({
  title,
  subtitle,
  moduleTag,
  icon,
  capabilities,
  extraSection,
}: ModulePlaceholderPageProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="info">{moduleTag}</Badge>
            <Badge variant="neutral">UI Scaffold · Mock Preview</Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>

        <Button
          variant="secondary"
          icon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate('/')}
        >
          Back to Overview
        </Button>
      </div>

      {extraSection}

      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-600/15">
            {icon}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Module Foundation Ready
              </h2>
              <Layers className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              This workspace route is configured in the FinSentinel AI shell and
              prepared to connect with FastAPI endpoints via{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
                src/services/financeService.ts
              </code>
              .
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {capabilities.map((cap) => (
            <div
              key={cap.title}
              className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                {cap.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {cap.description}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
