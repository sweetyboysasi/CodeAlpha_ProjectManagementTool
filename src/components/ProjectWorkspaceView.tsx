import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  formatFullDate,
  formatRelativeTime,
  PRIORITY_OPTIONS,
  PROJECT_STATUS_LABELS,
} from '../lib/format';
import type {
  ActivityItem,
  Project,
  Task,
  TaskStatus,
  User,
} from '../types';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { KanbanBoard } from './KanbanBoard';
import { TaskListView } from './TaskListView';

interface ProjectWorkspaceViewProps {
  project: Project;
  tasks: Task[];
  activities: ActivityItem[];
  users: User[];
  currentUserId: string;
  globalSearch: string;
  onBack: () => void;
  onEditProject: () => void;
  onDeleteProject: () => void;
  onAddTask: (defaultStatus?: TaskStatus) => void;
  onMoveTask: (taskId: string, nextStatus: TaskStatus) => void;
  onOpenTask: (taskId: string) => void;
  onAddMember: (input: { userId: string; role: 'lead' | 'member' }) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}

export function ProjectWorkspaceView({
  project,
  tasks,
  activities,
  users,
  currentUserId,
  globalSearch,
  onBack,
  onEditProject,
  onDeleteProject,
  onAddTask,
  onMoveTask,
  onOpenTask,
  onAddMember,
  onRemoveMember,
}: ProjectWorkspaceViewProps) {
  const [tab, setTab] = useState<'board' | 'list' | 'team' | 'activity'>('board');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<'lead' | 'member'>('member');
  const [inviting, setInviting] = useState(false);

  const canManage =
    project.ownerId === currentUserId ||
    project.members.some((m) => m.userId === currentUserId && (m.role === 'owner' || m.role === 'lead'));
  const isOwner = project.ownerId === currentUserId;

  const query = globalSearch.trim().toLowerCase();
  const filteredTasks = tasks.filter((t) => {
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (assigneeFilter !== 'all') {
      if (assigneeFilter === 'unassigned' && t.assigneeId) return false;
      if (assigneeFilter !== 'unassigned' && t.assigneeId !== assigneeFilter) return false;
    }
    if (
      query &&
      !t.title.toLowerCase().includes(query) &&
      !t.code.toLowerCase().includes(query) &&
      !t.description.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const memberUsers = project.members
    .map((member) => {
      const user = users.find((u) => u.id === member.userId);
      if (!user) return null;
      return { ...member, user };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const nonMembers = users.filter((u) => !project.members.some((m) => m.userId === u.id));

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setInviting(true);
    try {
      await onAddMember({ userId: selectedUserId, role: selectedRole });
      setSelectedUserId('');
      setInviteOpen(false);
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to projects</span>
        </button>

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">{project.key}</span>
              <span aria-hidden="true">·</span>
              <span>{PROJECT_STATUS_LABELS[project.status]}</span>
              <span aria-hidden="true">·</span>
              <span>
                {formatFullDate(project.startDate)} – {formatFullDate(project.deadline)}
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900">
              {project.name}
            </h1>
            {project.description && (
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{project.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAddTask('todo')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
            {canManage && (
              <button
                type="button"
                onClick={onEditProject}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={onDeleteProject}
                aria-label={`Delete project ${project.name}`}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-[#B91C1C]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Workspace sub-navigation & progress */}
        <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Project workspace views"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {(
              [
                { id: 'board', label: 'Board' },
                { id: 'list', label: 'List' },
                { id: 'team', label: `Team (${memberUsers.length})` },
                { id: 'activity', label: 'Activity' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="w-32 overflow-hidden rounded-full bg-slate-100 h-2">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${project.progress.percent}%`,
                  backgroundColor: project.accentColor,
                }}
              />
            </div>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
              {project.progress.percent}% complete ({project.progress.completed}/{project.progress.total})
            </span>
          </div>
        </div>
      </div>

      {/* Filters for Board & List */}
      {(tab === 'board' || tab === 'list') && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-priority" className="text-xs font-medium text-slate-500">
              Priority
            </label>
            <select
              id="filter-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">All priorities</option>
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="filter-assignee" className="text-xs font-medium text-slate-500">
              Assignee
            </label>
            <select
              id="filter-assignee"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">All members</option>
              <option value="unassigned">Unassigned</option>
              {memberUsers.map(({ user }) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </div>
          {(priorityFilter !== 'all' || assigneeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setPriorityFilter('all');
                setAssigneeFilter('all');
              }}
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Tab Content */}
      {tab === 'board' &&
        (tasks.length === 0 ? (
          <EmptyState
            icon={<FolderPlus className="h-5 w-5" />}
            title="No tasks in this project yet"
            description="Create your first task and organize it across To Do, In Progress, Review, and Completed."
            actionLabel="Add First Task"
            onAction={() => onAddTask('todo')}
          />
        ) : (
          <KanbanBoard
            tasks={filteredTasks}
            users={users}
            onMoveTask={onMoveTask}
            onOpenTask={onOpenTask}
            onQuickAdd={(status) => onAddTask(status)}
          />
        ))}

      {tab === 'list' &&
        (filteredTasks.length === 0 ? (
          <EmptyState
            icon={<FolderPlus className="h-5 w-5" />}
            title="No matching tasks"
            description="Create a task or adjust your active filters."
            actionLabel="Add Task"
            onAction={() => onAddTask('todo')}
          />
        ) : (
          <TaskListView
            tasks={filteredTasks}
            users={users}
            onOpenTask={onOpenTask}
            onMoveTask={onMoveTask}
          />
        ))}

      {tab === 'team' && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Project Members
              </h2>
              <p className="text-xs text-slate-500">
                Collaborators with access to tasks, comments, and activity in {project.name}.
              </p>
            </div>
            {canManage && nonMembers.length > 0 && (
              <button
                type="button"
                onClick={() => setInviteOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Member</span>
              </button>
            )}
          </div>

          {inviteOpen && (
            <form
              onSubmit={handleInviteSubmit}
              className="flex flex-wrap items-end gap-3 border-b border-slate-100 bg-slate-50 px-6 py-4"
            >
              <div className="min-w-[200px] flex-1">
                <label htmlFor="invite-user" className="mb-1 block text-xs font-medium text-slate-700">
                  Team Member
                </label>
                <select
                  id="invite-user"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select a member...</option>
                  {nonMembers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="invite-role" className="mb-1 block text-xs font-medium text-slate-700">
                  Role
                </label>
                <select
                  id="invite-role"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as 'lead' | 'member')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="member">Member</option>
                  <option value="lead">Lead</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={inviting || !selectedUserId}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {inviting ? 'Adding...' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Cancel add member"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          )}

          <ul className="divide-y divide-slate-100">
            {memberUsers.map(({ user, role }) => {
              const assignedCount = tasks.filter(
                (t) => t.assigneeId === user.id && t.status !== 'completed'
              ).length;
              return (
                <li key={user.id} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={user.name}
                      avatarUrl={user.avatarUrl}
                      color={user.avatarColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {user.title} · {user.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <span className="hidden text-xs text-slate-500 sm:inline">
                      {assignedCount} open {assignedCount === 1 ? 'task' : 'tasks'}
                    </span>
                    <span className="text-xs font-medium capitalize text-slate-700">{role}</span>
                    {canManage && user.id !== project.ownerId && (
                      <button
                        type="button"
                        onClick={() => onRemoveMember(user.id)}
                        className="text-xs font-medium text-[#B91C1C] hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === 'activity' && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Project Activity History
            </h2>
          </div>
          {activities.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">
              No activity recorded in this project yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activities.map((act) => {
                const actor = users.find((u) => u.id === act.actorId);
                return (
                  <li key={act.id} className="flex items-center justify-between gap-4 px-6 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        name={actor?.name ?? 'User'}
                        avatarUrl={actor?.avatarUrl}
                        color={actor?.avatarColor}
                        size="xs"
                      />
                      <span className="truncate text-sm text-slate-700">{act.summary}</span>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-slate-400">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
