export type UserRole = 'admin' | 'member';
export type ProjectStatus = 'active' | 'on_hold' | 'completed';
export type ProjectMemberRole = 'owner' | 'lead' | 'member';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type NotificationType =
  | 'assignment'
  | 'task_update'
  | 'comment'
  | 'deadline'
  | 'project_invite';

export type NavSection =
  | 'dashboard'
  | 'projects'
  | 'workspace'
  | 'team'
  | 'activity'
  | 'notifications'
  | 'settings';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  bio: string;
  avatarUrl: string;
  avatarColor: string;
  online?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  userId: string;
  role: ProjectMemberRole;
  joinedAt: string;
}

export interface ProjectProgress {
  total: number;
  completed: number;
  percent: number;
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  startDate: string;
  deadline: string;
  accentColor: string;
  ownerId: string;
  members: ProjectMember[];
  progress: ProjectProgress;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  code: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  reporterId: string;
  dueDate: string;
  order: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  projectId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string | null;
  projectId: string | null;
  taskId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  projectId: string;
  taskId: string | null;
  actorId: string;
  action: string;
  summary: string;
  meta: Record<string, string>;
  createdAt: string;
  updatedAt: string;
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

export interface DashboardPayload {
  metrics: DashboardMetrics;
  upcomingDeadlines: Task[];
  recentActivities: ActivityItem[];
  projects: Project[];
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
