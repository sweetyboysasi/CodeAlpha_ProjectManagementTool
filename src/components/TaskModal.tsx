import { useEffect, useState, type FormEvent } from 'react';
import { Send, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import {
  formatRelativeTime,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
} from '../lib/format';
import { getSocket } from '../lib/socket';
import type {
  ActivityItem,
  Project,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  User,
} from '../types';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';

interface TaskModalProps {
  taskId: string | null;
  projects: Project[];
  users: User[];
  currentUser: User;
  onClose: () => void;
  onTaskUpdated: (task: Task) => void;
  onTaskDeleted: (taskId: string) => void;
  onToast: (tone: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function TaskModal({
  taskId,
  projects,
  users,
  currentUser,
  onClose,
  onTaskUpdated,
  onTaskDeleted,
  onToast,
}: TaskModalProps) {
  const [task, setTask] = useState<Task | null>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'comments' | 'activity'>('comments');

  // Editable task fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  // Comment input
  const [commentBody, setCommentBody] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Delete confirmation
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!taskId) {
      setTask(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setActiveTab('comments');
    api
      .getTask(taskId)
      .then((res) => {
        if (cancelled) return;
        setTask(res.task);
        setComments(res.comments);
        setActivities(res.activities);
        setTitle(res.task.title);
        setDescription(res.task.description);
        setStatus(res.task.status);
        setPriority(res.task.priority);
        setAssigneeId(res.task.assigneeId ?? '');
        setDueDate(res.task.dueDate);
      })
      .catch((err) => {
        if (!cancelled) {
          onToast('error', 'Failed to load task', err instanceof Error ? err.message : undefined);
          onClose();
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [taskId]);

  // Real-time comment & activity updates for open task
  useEffect(() => {
    if (!taskId) return;
    const socket = getSocket();
    if (!socket) return;

    const handleCommentCreated = (comment: TaskComment) => {
      if (comment.taskId !== taskId) return;
      setComments((prev) => (prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]));
    };
    const handleCommentDeleted = (payload: { commentId: string; taskId: string }) => {
      if (payload.taskId !== taskId) return;
      setComments((prev) => prev.filter((c) => c.id !== payload.commentId));
    };
    const handleActivityCreated = (act: ActivityItem) => {
      if (act.taskId !== taskId) return;
      setActivities((prev) => (prev.some((a) => a.id === act.id) ? prev : [act, ...prev]));
    };

    socket.on('comment:created', handleCommentCreated);
    socket.on('comment:deleted', handleCommentDeleted);
    socket.on('activity:created', handleActivityCreated);
    return () => {
      socket.off('comment:created', handleCommentCreated);
      socket.off('comment:deleted', handleCommentDeleted);
      socket.off('activity:created', handleActivityCreated);
    };
  }, [taskId]);

  if (!taskId) return null;

  const project = projects.find((p) => p.id === task?.projectId);
  const assignableUsers = project
    ? users.filter((u) => project.members.some((m) => m.userId === u.id))
    : users;

  const findUser = (id: string | null) => users.find((u) => u.id === id);

  const handleSaveChanges = async (e: FormEvent) => {
    e.preventDefault();
    if (!task || title.trim().length < 2) {
      onToast('error', 'Title must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateTask(task.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate,
      });
      setTask(res.task);
      onTaskUpdated(res.task);
      onToast('success', `${res.task.code} updated`);
    } catch (err) {
      onToast('error', 'Could not update task', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!task || !commentBody.trim()) return;
    setPostingComment(true);
    try {
      const res = await api.createComment(task.id, commentBody.trim());
      setComments((prev) => (prev.some((c) => c.id === res.comment.id) ? prev : [...prev, res.comment]));
      setCommentBody('');
      onToast('success', 'Comment posted');
    } catch (err) {
      onToast('error', 'Could not post comment', err instanceof Error ? err.message : undefined);
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      onToast('error', 'Could not delete comment', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    setDeleting(true);
    try {
      await api.deleteTask(task.id);
      setConfirmDeleteOpen(false);
      onTaskDeleted(task.id);
      onClose();
      onToast('success', `Deleted ${task.code}`);
    } catch (err) {
      onToast('error', 'Could not delete task', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-heading"
      >
        <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="font-mono font-semibold text-[#1D4ED8]">{task?.code ?? '...'}</span>
              {project && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="truncate text-slate-600">{project.name}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {task && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label={`Delete task ${task.code}`}
                  className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close task details"
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {loading || !task ? (
            <div className="space-y-4 p-6">
              <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-24 w-full animate-pulse rounded bg-slate-100" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-10 animate-pulse rounded bg-slate-100" />
                <div className="h-10 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
              {/* Left: task editor + comments */}
              <div className="p-6 lg:col-span-8 lg:border-r lg:border-slate-200">
                <form onSubmit={handleSaveChanges} className="space-y-4">
                  <div>
                    <label htmlFor="edit-task-title" className="sr-only">
                      Task Title
                    </label>
                    <input
                      id="edit-task-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-display text-lg font-semibold text-slate-900 transition-colors hover:border-slate-200 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-task-desc"
                      className="mb-1.5 block text-xs font-semibold text-slate-500"
                    >
                      Description
                    </label>
                    <textarea
                      id="edit-task-desc"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add detailed context or acceptance criteria..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>

                {/* Discussion & Activity tabs */}
                <div className="mt-7 border-t border-slate-200 pt-5">
                  <div className="mb-4 flex items-center gap-4 border-b border-slate-200">
                    <button
                      type="button"
                      onClick={() => setActiveTab('comments')}
                      className={`border-b-2 pb-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        activeTab === 'comments'
                          ? 'border-[#1D4ED8] text-[#1D4ED8]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Comments ({comments.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('activity')}
                      className={`border-b-2 pb-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        activeTab === 'activity'
                          ? 'border-[#1D4ED8] text-[#1D4ED8]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Activity ({activities.length})
                    </button>
                  </div>

                  {activeTab === 'comments' ? (
                    <div className="space-y-4">
                      {comments.length === 0 ? (
                        <p className="py-4 text-sm text-slate-500">
                          No comments yet. Start a conversation about this task.
                        </p>
                      ) : (
                        <ul className="space-y-4">
                          {comments.map((comment) => {
                            const author = findUser(comment.authorId);
                            const isMine = comment.authorId === currentUser.id;
                            return (
                              <li key={comment.id} className="flex items-start gap-3">
                                <Avatar
                                  name={author?.name ?? 'User'}
                                  avatarUrl={author?.avatarUrl}
                                  color={author?.avatarColor}
                                  size="sm"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs">
                                      <span className="font-semibold text-slate-900">
                                        {author?.name ?? 'Unknown member'}
                                      </span>
                                      <span aria-hidden="true" className="text-slate-300">
                                        ·
                                      </span>
                                      <span className="font-mono text-slate-500">
                                        {formatRelativeTime(comment.createdAt)}
                                      </span>
                                    </div>
                                    {isMine && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteComment(comment.id)}
                                        aria-label="Delete comment"
                                        className="text-xs text-slate-400 hover:text-[#B91C1C]"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                                    {comment.body}
                                  </p>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <form onSubmit={handlePostComment} className="pt-2">
                        <label htmlFor="new-comment-input" className="sr-only">
                          Add a comment
                        </label>
                        <div className="flex items-start gap-2.5">
                          <Avatar
                            name={currentUser.name}
                            avatarUrl={currentUser.avatarUrl}
                            color={currentUser.avatarColor}
                            size="sm"
                          />
                          <div className="flex-1">
                            <textarea
                              id="new-comment-input"
                              rows={2}
                              value={commentBody}
                              onChange={(e) => setCommentBody(e.target.value)}
                              placeholder="Write a comment for your team..."
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
                            />
                            <div className="mt-2 flex justify-end">
                              <button
                                type="submit"
                                disabled={postingComment || !commentBody.trim()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>{postingComment ? 'Posting...' : 'Post Comment'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activities.length === 0 ? (
                        <p className="py-4 text-sm text-slate-500">No history recorded yet.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {activities.map((act) => (
                            <li key={act.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                              <span className="text-slate-700">{act.summary}</span>
                              <span className="shrink-0 font-mono text-xs text-slate-400">
                                {formatRelativeTime(act.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: metadata sidebar */}
              <div className="space-y-5 bg-slate-50/70 p-6 lg:col-span-4">
                <div>
                  <label htmlFor="detail-status" className="mb-1.5 block text-xs font-semibold text-slate-500">
                    Status
                  </label>
                  <select
                    id="detail-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="detail-priority" className="mb-1.5 block text-xs font-semibold text-slate-500">
                    Priority
                  </label>
                  <select
                    id="detail-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="detail-assignee" className="mb-1.5 block text-xs font-semibold text-slate-500">
                    Assignee
                  </label>
                  <select
                    id="detail-assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {assignableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="detail-due" className="mb-1.5 block text-xs font-semibold text-slate-500">
                    Due Date
                  </label>
                  <input
                    id="detail-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div className="border-t border-slate-200 pt-4 text-xs text-slate-500 space-y-2">
                  <div className="flex justify-between gap-2">
                    <span>Reporter</span>
                    <span className="font-medium text-slate-700">
                      {findUser(task.reporterId)?.name ?? 'Member'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Updated</span>
                    <span className="font-mono text-slate-700">
                      {formatRelativeTime(task.updatedAt)}
                    </span>
                  </div>
                  {task.tags.length > 0 && (
                    <div className="flex justify-between gap-2 pt-1">
                      <span>Labels</span>
                      <span className="text-right text-slate-700">{task.tags.join(' · ')}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete ${task?.code ?? 'task'}?`}
        description="This permanently removes the task and all of its comments. This action cannot be undone."
        confirmLabel="Delete Task"
        busy={deleting}
        onConfirm={handleDeleteTask}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
