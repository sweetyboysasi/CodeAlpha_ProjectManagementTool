import type { ProjectStatus, Task, TaskPriority, TaskStatus } from '../types';

export const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'review', label: 'Review' },
  { value: 'completed', label: 'Completed' },
];

export const PRIORITY_OPTIONS: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
};

export const STATUS_LABEL_MAP: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  completed: 'Completed',
};

export const PRIORITY_LABEL_MAP: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  low: 'text-slate-600',
  medium: 'text-[#1D4ED8]',
  high: 'text-[#B45309]',
  critical: 'text-[#B91C1C]',
};

export const STATUS_TEXT_CLASS: Record<TaskStatus, string> = {
  todo: 'text-slate-600',
  in_progress: 'text-[#1D4ED8]',
  review: 'text-[#B45309]',
  completed: 'text-[#15803D]',
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatShortDate(dateValue: string): string {
  if (!dateValue) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateValue);
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatFullDate(dateValue: string): string {
  if (!dateValue) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateValue);
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function isOverdue(task: Pick<Task, 'dueDate' | 'status'>): boolean {
  if (task.status === 'completed') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(task.dueDate);
  if (!match) return false;
  const dueMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return dueMs < todayMs;
}

export function formatDueLabel(task: Pick<Task, 'dueDate' | 'status'>): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(task.dueDate);
  if (!match) return 'No date';
  const dueMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));
  if (task.status === 'completed') return formatShortDate(task.dueDate);
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`;
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  if (diffDays <= 7) return `In ${diffDays}d`;
  return formatShortDate(task.dueDate);
}

export function formatCompactDue(task: Pick<Task, 'dueDate' | 'status'>): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(task.dueDate);
  if (!match) return 'No date';
  const dueMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));
  if (task.status === 'completed') return formatShortDate(task.dueDate);
  if (diffDays < 0) return `${Math.abs(diffDays)}d late`;
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays <= 7) return `In ${diffDays}d`;
  return formatShortDate(task.dueDate);
}

export function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export function offsetDateInput(daysFromToday: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}
