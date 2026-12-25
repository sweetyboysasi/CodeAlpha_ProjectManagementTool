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
export type ActivityAction =
  | 'project_created'
  | 'project_updated'
  | 'project_deleted'
  | 'member_added'
  | 'member_removed'
  | 'task_created'
  | 'task_updated'
  | 'task_assigned'
  | 'task_moved'
  | 'task_deleted'
  | 'comment_added';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  title: string;
  department: string;
  bio: string;
  avatarUrl: string;
  avatarColor: string;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface ProjectMember {
  userId: string;
  role: ProjectMemberRole;
  joinedAt: string;
}

export interface ProjectRecord {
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
  createdAt: string;
  updatedAt: string;
}

export interface TaskRecord {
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

export interface CommentRecord {
  id: string;
  taskId: string;
  projectId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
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

export interface ActivityRecord {
  id: string;
  projectId: string;
  taskId: string | null;
  actorId: string;
  action: ActivityAction;
  summary: string;
  meta: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface DatabaseSnapshot {
  users: UserRecord[];
  projects: ProjectRecord[];
  tasks: TaskRecord[];
  comments: CommentRecord[];
  notifications: NotificationRecord[];
  activities: ActivityRecord[];
  sessions: SessionRecord[];
}
