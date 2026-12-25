import type {
  ActivityItem,
  DashboardPayload,
  NotificationItem,
  Project,
  ProjectMemberRole,
  ProjectStatus,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  User,
} from '../types';

// Kept strictly in JS memory (never written to localStorage or sessionStorage)
let sessionToken: string | null = null;

export function setAuthToken(token: string | null): void {
  sessionToken = token;
}

export function getAuthToken(): string | null {
  return sessionToken;
}

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'TASKORA');
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      response.status,
      typeof data?.error === 'string' ? data.error : 'Request failed. Please try again.'
    );
  }
  return data as T;
}

export const api = {
  // Auth
  async register(input: {
    name: string;
    email: string;
    password: string;
    title?: string;
    department?: string;
  }): Promise<{ user: User; token: string }> {
    const res = await request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(input: { email: string; password: string }): Promise<{ user: User; token: string }> {
    const res = await request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setAuthToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  async me(): Promise<{ user: User }> {
    return request<{ user: User }>('/auth/me');
  },

  async getSession(): Promise<{ authenticated: boolean; user: User | null }> {
    return request<{ authenticated: boolean; user: User | null }>('/auth/session');
  },

  // Users
  async listUsers(): Promise<{ users: User[] }> {
    return request<{ users: User[] }>('/users');
  },

  async updateProfile(input: {
    name?: string;
    title?: string;
    department?: string;
    bio?: string;
    avatarColor?: string;
  }): Promise<{ user: User }> {
    return request<{ user: User }>('/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async changePassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return request<{ message: string }>('/users/password', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  // Dashboard
  async getDashboard(): Promise<DashboardPayload> {
    return request<DashboardPayload>('/dashboard');
  },

  // Projects
  async listProjects(): Promise<{ projects: Project[] }> {
    return request<{ projects: Project[] }>('/projects');
  },

  async getProject(id: string): Promise<{
    project: Project;
    tasks: Task[];
    activities: ActivityItem[];
  }> {
    return request(`/projects/${encodeURIComponent(id)}`);
  },

  async createProject(input: {
    name: string;
    description?: string;
    startDate: string;
    deadline: string;
    status?: ProjectStatus;
    accentColor?: string;
    memberIds?: string[];
  }): Promise<{ project: Project }> {
    return request<{ project: Project }>('/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateProject(
    id: string,
    input: {
      name?: string;
      description?: string;
      startDate?: string;
      deadline?: string;
      status?: ProjectStatus;
      accentColor?: string;
    }
  ): Promise<{ project: Project }> {
    return request<{ project: Project }>(`/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async deleteProject(id: string): Promise<{ message: string; projectId: string }> {
    return request(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async addProjectMember(
    projectId: string,
    input: { userId?: string; email?: string; role: Exclude<ProjectMemberRole, 'owner'> }
  ): Promise<{ project: Project }> {
    return request<{ project: Project }>(`/projects/${encodeURIComponent(projectId)}/members`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async removeProjectMember(projectId: string, userId: string): Promise<{ project: Project }> {
    return request<{ project: Project }>(
      `/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`,
      { method: 'DELETE' }
    );
  },

  // Tasks
  async listTasks(params?: {
    projectId?: string;
    status?: string;
    priority?: string;
    assigneeId?: string;
    q?: string;
  }): Promise<{ tasks: Task[] }> {
    const query = new URLSearchParams();
    if (params?.projectId) query.set('projectId', params.projectId);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.priority && params.priority !== 'all') query.set('priority', params.priority);
    if (params?.assigneeId && params.assigneeId !== 'all') query.set('assigneeId', params.assigneeId);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    return request<{ tasks: Task[] }>(`/tasks${qs ? `?${qs}` : ''}`);
  },

  async getTask(id: string): Promise<{
    task: Task;
    comments: TaskComment[];
    activities: ActivityItem[];
  }> {
    return request(`/tasks/${encodeURIComponent(id)}`);
  },

  async createTask(input: {
    projectId: string;
    title: string;
    description?: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId?: string | null;
    dueDate: string;
    tags?: string[];
  }): Promise<{ task: Task }> {
    return request<{ task: Task }>('/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateTask(
    id: string,
    input: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assigneeId?: string | null;
      dueDate?: string;
      order?: number;
      tags?: string[];
    }
  ): Promise<{ task: Task }> {
    return request<{ task: Task }>(`/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async deleteTask(id: string): Promise<{ message: string; taskId: string }> {
    return request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Comments
  async createComment(taskId: string, body: string): Promise<{ comment: TaskComment }> {
    return request<{ comment: TaskComment }>(`/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  async deleteComment(commentId: string): Promise<{ message: string; commentId: string }> {
    return request(`/tasks/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' });
  },

  // Notifications
  async listNotifications(): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    return request('/notifications');
  },

  async markNotificationRead(id: string): Promise<{ notification: NotificationItem }> {
    return request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  },

  async markAllNotificationsRead(): Promise<{ updatedCount: number }> {
    return request('/notifications/read-all', { method: 'PATCH' });
  },

  // Activities
  async listActivities(params?: { projectId?: string; limit?: number }): Promise<{
    activities: ActivityItem[];
  }> {
    const query = new URLSearchParams();
    if (params?.projectId) query.set('projectId', params.projectId);
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request(`/activities${qs ? `?${qs}` : ''}`);
  },
};
