import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ExceptionDistributionChart } from '../components/dashboard/ExceptionDistributionChart';
import { InvoiceProcessingChart } from '../components/dashboard/InvoiceProcessingChart';
import { KpiCard } from '../components/dashboard/KpiCard';
import { QuickActions } from '../components/dashboard/QuickActions';
import { RecentInvoicesTable } from '../components/dashboard/RecentInvoicesTable';
import type { AppOutletContext } from '../components/layout/AppLayout';
import { MOCK_DASHBOARD_OVERVIEW } from '../data/mockDashboardData';
import { financeService } from '../services/financeService';
import type { DashboardOverviewData } from '../types/finance';

export function OverviewPage() {
  const { globalSearchQuery } = useOutletContext<AppOutletContext>();
  const [dashboardData, setDashboardData] = useState<DashboardOverviewData>(
    MOCK_DASHBOARD_OVERVIEW,
  );

  useEffect(() => {
    let active = true;
    financeService.getDashboardOverview().then((data) => {
      if (active) {
        setDashboardData(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Executive Header & Quick Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
            Executive Finance Workspace · Nov 2026
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Financial Intelligence Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor invoices, financial exceptions and risk across your
            organization.
          </p>
        </div>

        <QuickActions />
      </div>

      {/* KPI Summary Grid */}
      <section aria-label="Key Financial Metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {dashboardData.kpis.map((metric) => (
            <KpiCard key={metric.id} metric={metric} />
          ))}
        </div>
      </section>

      {/* Analytics Section */}
      <section
        aria-label="Invoice and Exception Analytics"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <div className="xl:col-span-7">
          <InvoiceProcessingChart data={dashboardData.processingSeries} />
        </div>
        <div className="xl:col-span-5">
          <ExceptionDistributionChart
            data={dashboardData.exceptionDistribution}
          />
        </div>
      </section>

      {/* Recent Invoice Activity Table */}
      <section aria-label="Recent Invoice Activity">
        <RecentInvoicesTable
          invoices={dashboardData.recentInvoices}
          globalSearchQuery={globalSearchQuery}
        />
      </section>
    </div>
  );
}
