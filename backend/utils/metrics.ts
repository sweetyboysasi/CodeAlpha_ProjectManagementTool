import type { ProjectRecord, TaskPriority, TaskRecord, TaskStatus } from '../types';

export const TASK_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed'];
export const TASK_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'critical'];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  completed: 'Completed',
};

export const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Normalizes a YYYY-MM-DD date string or ISO string to UTC midnight ms.
 */
export function toDateDayMs(dateValue: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateValue);
  if (match) {
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) {
    return Number.NaN;
  }
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

export function isTaskOverdue(task: Pick<TaskRecord, 'dueDate' | 'status'>, now: Date = new Date()): boolean {
  if (task.status === 'completed') return false;
  const dueMs = toDateDayMs(task.dueDate);
  if (Number.isNaN(dueMs)) return false;
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return dueMs < todayMs;
}

export function daysUntilDue(dueDate: string, now: Date = new Date()): number | null {
  const dueMs = toDateDayMs(dueDate);
  if (Number.isNaN(dueMs)) return null;
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));
}

export interface DashboardMetrics {
  totalProjects: number;
  activeProjects: number;
  totalTasks: number;
  pendingTasks: number;
  completedTasks: number;
  overdueTasks: number;
  completionRate: number;
  statusBreakdown: Record<TaskStatus, number>;
  priorityBreakdown: Record<TaskPriority, number>;
}

export function computeDashboardMetrics(
  projects: Pick<ProjectRecord, 'status'>[],
  tasks: Pick<TaskRecord, 'status' | 'priority' | 'dueDate'>[],
  now: Date = new Date()
): DashboardMetrics {
  const statusBreakdown: Record<TaskStatus, number> = {
    todo: 0,
    in_progress: 0,
    review: 0,
    completed: 0,
  };
  const priorityBreakdown: Record<TaskPriority, number> = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };

  let overdueTasks = 0;

  for (const task of tasks) {
    statusBreakdown[task.status] = (statusBreakdown[task.status] ?? 0) + 1;
    priorityBreakdown[task.priority] = (priorityBreakdown[task.priority] ?? 0) + 1;
    if (isTaskOverdue(task, now)) {
      overdueTasks += 1;
    }
  }

  const totalTasks = tasks.length;
  const completedTasks = statusBreakdown.completed;
  const pendingTasks = totalTasks - completedTasks;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => p.status === 'active').length,
    totalTasks,
    pendingTasks,
    completedTasks,
    overdueTasks,
    completionRate,
    statusBreakdown,
    priorityBreakdown,
  };
}

export function getUpcomingDeadlines(
  tasks: TaskRecord[],
  windowDays = 14,
  now: Date = new Date()
): TaskRecord[] {
  return tasks
    .filter((task) => {
      if (task.status === 'completed') return false;
      const diff = daysUntilDue(task.dueDate, now);
      return diff !== null && diff <= windowDays;
    })
    .sort((a, b) => {
      const diffA = toDateDayMs(a.dueDate);
      const diffB = toDateDayMs(b.dueDate);
      if (diffA !== diffB) return diffA - diffB;
      return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    });
}

export function computeProjectProgress(tasks: Pick<TaskRecord, 'status'>[]): {
  total: number;
  completed: number;
  percent: number;
} {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}

export function generateProjectKey(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (cleaned.length === 0) return 'PRJ';
  if (cleaned.length === 1) return cleaned[0].slice(0, 4).toUpperCase();
  return cleaned
    .map((word) => word[0])
    .join('')
    .slice(0, 5)
    .toUpperCase();
}

export function nextTaskCode(projectKey: string, existingCodes: string[]): string {
  const prefix = `${projectKey.toUpperCase()}-`;
  let maxNum = 0;
  for (const code of existingCodes) {
    if (code.startsWith(prefix)) {
      const num = Number.parseInt(code.slice(prefix.length), 10);
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `${prefix}${maxNum + 1}`;
}

export function canAccessProject(
  project: Pick<ProjectRecord, 'ownerId' | 'members'>,
  userId: string
): boolean {
  if (project.ownerId === userId) return true;
  return project.members.some((m) => m.userId === userId);
}

export function canManageProject(
  project: Pick<ProjectRecord, 'ownerId' | 'members'>,
  userId: string
): boolean {
  if (project.ownerId === userId) return true;
  return project.members.some((m) => m.userId === userId && (m.role === 'owner' || m.role === 'lead'));
}

export function isValidKanbanStatus(status: string): status is TaskStatus {
  return (TASK_STATUSES as string[]).includes(status);
}

export function isValidPriority(priority: string): priority is TaskPriority {
  return (TASK_PRIORITIES as string[]).includes(priority);
}

export function sortTasksByBoardOrder(tasks: TaskRecord[]): TaskRecord[] {
  return [...tasks].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  });
}

export function sanitizeText(value: string, maxLength = 2000): string {
  return value.replace(/\0/g, '').trim().slice(0, maxLength);
}

export function isSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must include both letters and numbers.' };
  }
  return { valid: true };
}
