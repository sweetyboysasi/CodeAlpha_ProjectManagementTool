import { ArrowRight, FolderKanban } from 'lucide-react';
import {
  formatDueLabel,
  formatRelativeTime,
  isOverdue,
  PRIORITY_LABEL_MAP,
  PRIORITY_TEXT_CLASS,
  STATUS_LABEL_MAP,
} from '../lib/format';
import type { DashboardPayload, Task, TaskStatus, User } from '../types';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';

interface DashboardViewProps {
  data: DashboardPayload | null;
  loading: boolean;
  users: User[];
  currentUser: User;
  onCreateProject: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenTask: (taskId: string) => void;
  onViewAllProjects: () => void;
  onViewAllActivity: () => void;
}

const STATUS_BAR_META: { key: TaskStatus; label: string; color: string }[] = [
  { key: 'todo', label: 'To Do', color: '#94A3B8' },
  { key: 'in_progress', label: 'In Progress', color: '#1D4ED8' },
  { key: 'review', label: 'Review', color: '#D97706' },
  { key: 'completed', label: 'Completed', color: '#15803D' },
];

export function DashboardView({
  data,
  loading,
  users,
  currentUser,
  onCreateProject,
  onOpenProject,
  onOpenTask,
  onViewAllProjects,
  onViewAllActivity,
}: DashboardViewProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { metrics, upcomingDeadlines, recentActivities, projects } = data;
  const firstName = currentUser.name.split(' ')[0];
  const findUser = (id: string | null) => users.find((u) => u.id === id);
  const findProjectName = (projectId: string) =>
    projects.find((p) => p.id === projectId)?.name ?? 'Project';

  const kpis = [
    { label: 'Total Projects', value: metrics.totalProjects, hint: `${metrics.activeProjects} active` },
    { label: 'Total Tasks', value: metrics.totalTasks, hint: `${metrics.completionRate}% done` },
    { label: 'Pending Tasks', value: metrics.pendingTasks, hint: 'Across open stages' },
    { label: 'Completed Tasks', value: metrics.completedTasks, hint: 'Finished work', tone: 'text-[#15803D]' },
    {
      label: 'Overdue Tasks',
      value: metrics.overdueTasks,
      hint: metrics.overdueTasks > 0 ? 'Needs attention' : 'On schedule',
      tone: metrics.overdueTasks > 0 ? 'text-[#B91C1C]' : 'text-slate-900',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting header */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Here is your current progress across projects, tasks, and team deadlines.
          </p>
        </div>
      </div>

      {/* 5-metric KPI strip */}
      <section aria-label="Workspace metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
        {kpis.map((kpi, idx) => (
          <div
            key={kpi.label}
            className={`rounded-xl border border-slate-200 bg-white p-4 sm:p-5 ${
              idx === kpis.length - 1 ? 'col-span-2 sm:col-span-1' : ''
            }`}
          >
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl ${
                kpi.tone ?? 'text-slate-900'
              }`}
            >
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{kpi.hint}</p>
          </div>
        ))}
      </section>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="Create your first project workspace"
          description="Organize milestones, assign tasks across a four-stage Kanban board, and collaborate with your team in real time."
          actionLabel="Create Project"
          onAction={onCreateProject}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: task breakdown + upcoming deadlines */}
          <div className="space-y-6 lg:col-span-7">
            {/* Status breakdown */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Task Distribution
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {metrics.completedTasks} of {metrics.totalTasks} completed
                </span>
              </div>

              <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {metrics.totalTasks > 0 &&
                  STATUS_BAR_META.map((seg) => {
                    const count = metrics.statusBreakdown[seg.key] ?? 0;
                    const widthPct = (count / metrics.totalTasks) * 100;
                    if (widthPct <= 0) return null;
                    return (
                      <div
                        key={seg.key}
                        title={`${seg.label}: ${count}`}
                        style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                      />
                    );
                  })}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {STATUS_BAR_META.map((seg) => (
                  <div key={seg.key} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-xs text-slate-600">{seg.label}</span>
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {metrics.statusBreakdown[seg.key] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Upcoming deadlines */}
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Upcoming Deadlines
                </h2>
                <span className="text-xs text-slate-500">Next 21 days & overdue</span>
              </div>

              {upcomingDeadlines.length === 0 ? (
                <p className="px-6 py-10 text-center text-sm text-slate-500">
                  No pending deadlines in the next three weeks.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {upcomingDeadlines.map((task: Task) => {
                    const assignee = findUser(task.assigneeId);
                    const overdue = isOverdue(task);
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => onOpenTask(task.id)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 sm:px-6"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {task.title}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              <span className="font-mono font-medium text-slate-600">{task.code}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{findProjectName(task.projectId)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{STATUS_LABEL_MAP[task.status]}</span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-medium ${PRIORITY_TEXT_CLASS[task.priority]}`}>
                                {PRIORITY_LABEL_MAP[task.priority]}
                              </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            <span
                              className={`font-mono text-xs font-medium tabular-nums ${
                                overdue ? 'text-[#B91C1C]' : 'text-slate-600'
                              }`}
                            >
                              {formatDueLabel(task)}
                            </span>
                            {assignee && (
                              <Avatar
                                name={assignee.name}
                                avatarUrl={assignee.avatarUrl}
                                color={assignee.avatarColor}
                                size="xs"
                              />
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right column: active projects + recent activity */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <h2 className="font-display text-base font-semibold text-slate-900">Projects</h2>
                <button
                  type="button"
                  onClick={onViewAllProjects}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {projects.slice(0, 4).map((project) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-slate-50 sm:px-6"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">
                          {project.name}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          {project.progress.percent}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${project.progress.percent}%`,
                            backgroundColor: project.accentColor,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {project.progress.completed} of {project.progress.total} tasks · {project.members.length} members
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recent Activity
                </h2>
                <button
                  type="button"
                  onClick={onViewAllActivity}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  <span>Full log</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              {recentActivities.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-slate-500">
                  Activity will appear as your team updates tasks.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentActivities.slice(0, 6).map((act) => {
                    const actor = findUser(act.actorId);
                    return (
                      <li key={act.id} className="flex items-start gap-3 px-5 py-3 sm:px-6">
                        <Avatar
                          name={actor?.name ?? 'User'}
                          avatarUrl={actor?.avatarUrl}
                          color={actor?.avatarColor}
                          size="xs"
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs leading-relaxed text-slate-700">{act.summary}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {formatRelativeTime(act.createdAt)}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
