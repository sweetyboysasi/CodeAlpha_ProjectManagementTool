import { useState } from 'react';
import { Activity } from 'lucide-react';
import { formatRelativeTime } from '../lib/format';
import type { ActivityItem, Project, User } from '../types';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';

interface ActivityViewProps {
  activities: ActivityItem[];
  projects: Project[];
  users: User[];
  onOpenTask: (taskId: string) => void;
}

export function ActivityView({ activities, projects, users, onOpenTask }: ActivityViewProps) {
  const [projectFilter, setProjectFilter] = useState('all');

  const filtered = activities.filter(
    (act) => projectFilter === 'all' || act.projectId === projectFilter
  );

  const findUser = (id: string) => users.find((u) => u.id === id);
  const findProject = (id: string) => projects.find((p) => p.id === id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Activity
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Chronological history of task updates, assignments, comments, and project milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="activity-project-filter" className="text-xs font-medium text-slate-500">
            Project
          </label>
          <select
            id="activity-project-filter"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No activity recorded yet"
          description="Changes to projects, tasks, assignments, and comments will show up here automatically."
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {filtered.map((act) => {
              const actor = findUser(act.actorId);
              const project = findProject(act.projectId);
              return (
                <li key={act.id} className="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar
                      name={actor?.name ?? 'User'}
                      avatarUrl={actor?.avatarUrl}
                      color={actor?.avatarColor}
                      size="sm"
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <p className="text-sm text-slate-800">{act.summary}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{project?.name ?? 'Project'}</span>
                        {act.taskId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onOpenTask(act.taskId!)}
                              className="font-medium text-[#1D4ED8] hover:underline"
                            >
                              Open task
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-slate-400">
                    {formatRelativeTime(act.createdAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
