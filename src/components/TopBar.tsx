import { Bell, Menu, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatRelativeTime } from '../lib/format';
import type { NavSection, NotificationItem } from '../types';

interface TopBarProps {
  activeSection: NavSection;
  activeProjectName?: string;
  searchQuery: string;
  notifications: NotificationItem[];
  unreadCount: number;
  onSearchChange: (q: string) => void;
  onOpenMobileMenu: () => void;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  onOpenNotifications: () => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notification: NotificationItem) => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  projects: 'Projects',
  workspace: 'Projects',
  team: 'Team',
  activity: 'Activity',
  notifications: 'Notifications',
  settings: 'Settings',
};

export function TopBar({
  activeSection,
  activeProjectName,
  searchQuery,
  notifications,
  unreadCount,
  onSearchChange,
  onOpenMobileMenu,
  onPrimaryAction,
  primaryActionLabel,
  onOpenNotifications,
  onMarkNotificationRead,
  onMarkAllRead,
  onSelectNotification,
}: TopBarProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [popoverOpen]);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="font-display font-semibold text-slate-900 whitespace-nowrap">
            {SECTION_LABELS[activeSection]}
          </span>
          {activeSection === 'workspace' && activeProjectName && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <span className="truncate font-medium text-slate-600">{activeProjectName}</span>
            </>
          )}
        </div>
      </div>

      {/* Right: search + notification bell + primary CTA */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <div className="relative hidden md:block">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks or projects..."
            aria-label="Search tasks or projects"
            className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none lg:w-64"
          />
        </div>

        {/* Notifications popover trigger */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setPopoverOpen((prev) => !prev)}
            aria-label={
              unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
            }
            aria-expanded={popoverOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1D4ED8] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {popoverOpen && (
            <div
              role="region"
              aria-label="Recent notifications"
              className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-slate-500">
                    You are all caught up.
                  </p>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.read) onMarkNotificationRead(n.id);
                        onSelectNotification(n);
                        setPopoverOpen(false);
                      }}
                      className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        !n.read ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900">{n.title}</p>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.message}</p>
                    </button>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenNotifications();
                }}
                className="block w-full border-t border-slate-100 px-4 py-2.5 text-center text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View all notifications
              </button>
            </div>
          )}
        </div>

        {onPrimaryAction && primaryActionLabel && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{primaryActionLabel}</span>
            <span className="sm:hidden">New</span>
          </button>
        )}
      </div>
    </header>
  );
}
