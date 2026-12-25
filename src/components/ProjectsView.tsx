import { useState } from 'react';
import { FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatShortDate, PROJECT_STATUS_LABELS } from '../lib/format';
import type { Project, ProjectStatus, User } from '../types';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';

interface ProjectsViewProps {
  projects: Project[];
  users: User[];
  currentUserId: string;
  globalSearch: string;
  onCreateProject: () => void;
  onOpenProject: (projectId: string) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
}

const STATUS_FILTERS: { id: 'all' | ProjectStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'completed', label: 'Completed' },
];

export function ProjectsView({
  projects,
  users,
  currentUserId,
  globalSearch,
  onCreateProject,
  onOpenProject,
  onEditProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const query = globalSearch.trim().toLowerCase();

  const filtered = projects.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (
      query &&
      !p.name.toLowerCase().includes(query) &&
      !p.description.toLowerCase().includes(query) &&
      !p.key.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const canManage = (project: Project) =>
    project.ownerId === currentUserId ||
    project.members.some((m) => m.userId === currentUserId && (m.role === 'owner' || m.role === 'lead'));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage deliverables, deadlines, and team workspaces.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateProject}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Filter segments */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter projects by status"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
        >
          {STATUS_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === opt.id}
              onClick={() => setStatusFilter(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'project' : 'projects'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create a project to organize tasks, invite collaborators, and track milestones.'
              : 'Try adjusting your search query or switching the status filter.'
          }
          actionLabel={projects.length === 0 ? 'Create Project' : undefined}
          onAction={projects.length === 0 ? onCreateProject : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const memberUsers = project.members
              .map((m) => users.find((u) => u.id === m.userId))
              .filter((u): u is User => Boolean(u));
            const isOwner = project.ownerId === currentUserId;
            return (
              <article
                key={project.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-600">{project.key}</span>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span>{PROJECT_STATUS_LABELS[project.status]}</span>
                    </p>
                    <h2 className="mt-1 truncate font-display text-base font-semibold text-slate-900 hover:text-[#1D4ED8]">
                      {project.name}
                    </h2>
                  </button>

                  {canManage(project) && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditProject(project)}
                        aria-label={`Edit ${project.name}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project)}
                          aria-label={`Delete ${project.name}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
                  {project.description || 'No description added yet.'}
                </p>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {project.progress.completed} of {project.progress.total} tasks
                    </span>
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {project.progress.percent}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${project.progress.percent}%`,
                        backgroundColor: project.accentColor,
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  <div className="flex -space-x-2">
                    {memberUsers.slice(0, 4).map((u) => (
                      <Avatar
                        key={u.id}
                        name={u.name}
                        avatarUrl={u.avatarUrl}
                        color={u.avatarColor}
                        size="xs"
                        className="ring-2 ring-white"
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-slate-500">
                      Due {formatShortDate(project.deadline)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                    >
                      Open
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
