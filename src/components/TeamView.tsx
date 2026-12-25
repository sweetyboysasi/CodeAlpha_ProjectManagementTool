import { UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Project, Task, User } from '../types';
import { Avatar } from './Avatar';

interface TeamViewProps {
  users: User[];
  projects: Project[];
  tasks: Task[];
  currentUserId: string;
  onAddUserToProject: (projectId: string, userId: string, role: 'lead' | 'member') => Promise<void>;
}

export function TeamView({
  users,
  projects,
  tasks,
  currentUserId,
  onAddUserToProject,
}: TeamViewProps) {
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);
  const [targetProjectId, setTargetProjectId] = useState('');
  const [targetRole, setTargetRole] = useState<'lead' | 'member'>('member');
  const [submitting, setSubmitting] = useState(false);

  const manageableProjects = projects.filter(
    (p) =>
      p.ownerId === currentUserId ||
      p.members.some((m) => m.userId === currentUserId && (m.role === 'owner' || m.role === 'lead'))
  );

  const handleAssign = async (e: FormEvent, userId: string) => {
    e.preventDefault();
    if (!targetProjectId) return;
    setSubmitting(true);
    try {
      await onAddUserToProject(targetProjectId, userId, targetRole);
      setAssigningUserId(null);
      setTargetProjectId('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Team</h1>
        <p className="mt-1 text-sm text-slate-600">
          Member profiles, roles, active workload, and project assignments.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {users.map((user) => {
          const memberProjects = projects.filter((p) =>
            p.members.some((m) => m.userId === user.id)
          );
          const openTasks = tasks.filter(
            (t) => t.assigneeId === user.id && t.status !== 'completed'
          ).length;
          const completedTasks = tasks.filter(
            (t) => t.assigneeId === user.id && t.status === 'completed'
          ).length;
          const eligibleProjects = manageableProjects.filter(
            (p) => !p.members.some((m) => m.userId === user.id)
          );
          const isOpen = assigningUserId === user.id;

          return (
            <article
              key={user.id}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <Avatar
                    name={user.name}
                    avatarUrl={user.avatarUrl}
                    color={user.avatarColor}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base font-semibold text-slate-900">
                      {user.name}
                    </h2>
                    <p className="truncate text-xs font-medium text-slate-600">
                      {user.title} · {user.department}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-slate-500">{user.email}</p>
                  </div>
                </div>
                {user.online && (
                  <span className="shrink-0 text-xs font-medium text-[#15803D]">Online</span>
                )}
              </div>

              {user.bio && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{user.bio}</p>
              )}

              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <p className="text-slate-500">Projects</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {memberProjects.length}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Open tasks</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {openTasks}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Completed</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#15803D] tabular-nums">
                    {completedTasks}
                  </p>
                </div>
              </div>

              {eligibleProjects.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  {isOpen ? (
                    <form
                      onSubmit={(e) => handleAssign(e, user.id)}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <select
                        value={targetProjectId}
                        onChange={(e) => setTargetProjectId(e.target.value)}
                        required
                        aria-label={`Select project for ${user.name}`}
                        className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Choose project...</option>
                        {eligibleProjects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value as 'lead' | 'member')}
                        aria-label="Member role"
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="member">Member</option>
                        <option value="lead">Lead</option>
                      </select>
                      <button
                        type="submit"
                        disabled={submitting || !targetProjectId}
                        className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssigningUserId(null)}
                        className="rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAssigningUserId(user.id);
                        setTargetProjectId(eligibleProjects[0]?.id ?? '');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Add to project</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
