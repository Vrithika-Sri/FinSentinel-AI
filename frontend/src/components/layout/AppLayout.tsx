import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { financeService } from '../../services/financeService';
import type { NotificationItem } from '../../types/finance';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export interface AppOutletContext {
  globalSearchQuery: string;
  setGlobalSearchQuery: (value: string) => void;
}

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let active = true;
    financeService.getNotifications().then((items) => {
      if (active) {
        setNotifications(items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`flex min-h-screen flex-col transition-all duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[260px]'
        }`}
      >
        <Topbar
          searchQuery={globalSearchQuery}
          onSearchChange={setGlobalSearchQuery}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          notifications={notifications}
          onMarkAllRead={handleMarkAllRead}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet
            context={
              {
                globalSearchQuery,
                setGlobalSearchQuery,
              } satisfies AppOutletContext
            }
          />
        </main>
      </div>
    </div>
  );
}
