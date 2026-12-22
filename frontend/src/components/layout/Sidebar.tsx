import {
  AlertTriangle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { ComponentType } from 'react';

interface NavItem {
  label: string;
  path: string;
  icon: ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', path: '/', icon: LayoutDashboard },
  { label: 'Invoices', path: '/invoices', icon: FileText },
  { label: 'Exceptions', path: '/exceptions', icon: AlertTriangle, badge: '89' },
  { label: 'Fraud & Risk', path: '/fraud-risk', icon: ShieldAlert, badge: '12' },
  { label: 'Approvals', path: '/approvals', icon: CheckSquare, badge: '36' },
  { label: 'Audit Trail', path: '/audit-trail', icon: History },
  { label: 'Settings', path: '/settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800/80 bg-[#101828] text-slate-300 transition-all duration-200 ease-out ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'
        } w-[260px] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-800/90 px-4 ${
            collapsed ? 'lg:justify-center lg:px-2' : 'justify-between'
          }`}
        >
          <NavLink
            to="/"
            onClick={onCloseMobile}
            className="flex min-w-0 items-center gap-3 focus:outline-none"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-inner ring-1 ring-indigo-400/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-[14px] font-semibold tracking-tight text-white">
                FinSentinel AI
              </p>
              <p className="truncate text-[11px] font-medium text-slate-400">
                Intelligent Finance Operations
              </p>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div
            className={`mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            Workspace
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group relative flex items-center rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                    collapsed ? 'lg:justify-center lg:px-0' : 'justify-between'
                  } ${
                    isActive
                      ? 'bg-[#1D2939] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-blue-500"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span
                      className={`flex min-w-0 items-center gap-3 ${
                        collapsed ? 'lg:gap-0' : ''
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-blue-400'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span
                        className={`truncate ${collapsed ? 'lg:hidden' : ''}`}
                      >
                        {item.label}
                      </span>
                    </span>

                    {item.badge ? (
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                          collapsed ? 'lg:hidden' : ''
                        } ${
                          isActive
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-slate-800 text-slate-400 group-hover:text-slate-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Collapse Control & Environment Footer */}
        <div className="shrink-0 border-t border-slate-800/90 p-3">
          <div
            className={`mb-2.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2.5 ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-300">
                Approval Engine
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-400">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                UI Preview
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Sample telemetry loaded locally. API client ready for FastAPI.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 lg:flex ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {!collapsed ? <span>Collapse sidebar</span> : null}
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
