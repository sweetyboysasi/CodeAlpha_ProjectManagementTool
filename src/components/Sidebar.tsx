import {
  Activity,
  Bell,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { NavSection, Project, User } from '../types';
import { Avatar } from './Avatar';

interface SidebarProps {
  activeSection: NavSection;
  activeProjectId: string | null;
  projects: Project[];
  currentUser: User;
  unreadNotifications: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenProject: (projectId: string) => void;
  onCreateProject: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  activeProjectId,
  projects,
  currentUser,
  unreadNotifications,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onOpenProject,
  onCreateProject,
  onLogout,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-2"
        >
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="#1D4ED8" />
            <path
              d="M7 10h14M14 10v11M8.5 17.5l3 3 8-8"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TASKORA
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeSection === item.id ||
              (item.id === 'projects' && activeSection === 'workspace');
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadNotifications > 0 && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#1D4ED8]">
                      {unreadNotifications}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Project quick switcher */}
        <div className="mt-7">
          <div className="flex items-center justify-between px-3 pb-2">
            <span className="text-xs font-semibold text-slate-500">Projects</span>
            <button
              type="button"
              onClick={() => {
                onCreateProject();
                onCloseMobile();
              }}
              aria-label="Create new project"
              className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          {projects.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">No projects yet</p>
          ) : (
            <ul className="space-y-0.5">
              {projects.slice(0, 8).map((project) => {
                const isCurrent =
                  activeSection === 'workspace' && activeProjectId === project.id;
                return (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProject(project.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
                        isCurrent
                          ? 'bg-slate-100 font-medium text-slate-900'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: project.accentColor }}
                        className="h-2 w-2 shrink-0 rounded-sm"
                      />
                      <span className="truncate">{project.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </nav>

      {/* Current user footer */}
      <div className="shrink-0 border-t border-slate-200 p-3">
        <div className="flex items-center justify-between gap-2 rounded-lg p-2">
          <button
            type="button"
            onClick={() => {
              onNavigate('settings');
              onCloseMobile();
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <Avatar
              name={currentUser.name}
              avatarUrl={currentUser.avatarUrl}
              color={currentUser.avatarColor}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{currentUser.name}</p>
              <p className="truncate text-xs text-slate-500">{currentUser.title}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#B91C1C]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-[248px] shrink-0 lg:block">{sidebarBody}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-[268px] max-w-[85vw]">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
