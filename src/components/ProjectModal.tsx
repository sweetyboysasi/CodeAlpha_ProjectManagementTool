import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { offsetDateInput, todayDateInput } from '../lib/format';
import type { Project, ProjectStatus, User } from '../types';

interface ProjectModalProps {
  open: boolean;
  project?: Project | null;
  users: User[];
  currentUserId: string;
  onClose: () => void;
  onSave: (input: {
    name: string;
    description: string;
    startDate: string;
    deadline: string;
    status: ProjectStatus;
    accentColor: string;
    memberIds?: string[];
  }) => Promise<void>;
}

const ACCENT_OPTIONS = ['#1D4ED8', '#0F766E', '#4338CA', '#B45309', '#BE123C', '#334155'];

export function ProjectModal({
  open,
  project,
  users,
  currentUserId,
  onClose,
  onSave,
}: ProjectModalProps) {
  const isEdit = Boolean(project);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(todayDateInput());
  const [deadline, setDeadline] = useState(offsetDateInput(14));
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [accentColor, setAccentColor] = useState('#1D4ED8');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setName(project.name);
      setDescription(project.description);
      setStartDate(project.startDate);
      setDeadline(project.deadline);
      setStatus(project.status);
      setAccentColor(project.accentColor);
      setSelectedMembers(project.members.map((m) => m.userId));
    } else {
      setName('');
      setDescription('');
      setStartDate(todayDateInput());
      setDeadline(offsetDateInput(21));
      setStatus('active');
      setAccentColor('#1D4ED8');
      setSelectedMembers([]);
    }
    setError(null);
  }, [open, project]);

  if (!open) return null;

  const toggleMember = (userId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Project name must be at least 2 characters.');
      return;
    }
    if (deadline < startDate) {
      setError('Deadline must be on or after the start date.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        startDate,
        deadline,
        status,
        accentColor,
        ...(!isEdit ? { memberIds: selectedMembers } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save project.');
    } finally {
      setSaving(false);
    }
  };

  const otherUsers = users.filter((u) => u.id !== currentUserId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 id="project-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {isEdit ? 'Edit Project' : 'Create Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="prj-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Project Name
            </label>
            <input
              id="prj-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q3 Analytics Platform"
              required
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prj-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="prj-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline key objectives, scope, and deliverables..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prj-start" className="mb-1.5 block text-sm font-medium text-slate-700">
                Start Date
              </label>
              <input
                id="prj-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prj-deadline" className="mb-1.5 block text-sm font-medium text-slate-700">
                Deadline
              </label>
              <input
                id="prj-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prj-status" className="mb-1.5 block text-sm font-medium text-slate-700">
                Status
              </label>
              <select
                id="prj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Marker Color</span>
              <div className="flex h-10 items-center gap-2">
                {ACCENT_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Select color ${hex}`}
                    onClick={() => setAccentColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-md transition-transform ${
                      accentColor === hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {!isEdit && otherUsers.length > 0 && (
            <div>
              <span className="mb-2 block text-sm font-medium text-slate-700">
                Add Team Members
              </span>
              <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {otherUsers.map((user) => (
                  <label
                    key={user.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <input
                        type="checkbox"
                        checked={selectedMembers.includes(user.id)}
                        onChange={() => toggleMember(user.id)}
                        className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                      />
                      <span className="truncate font-medium text-slate-800">{user.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{user.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
