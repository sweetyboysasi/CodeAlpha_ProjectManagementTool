import crypto from 'crypto';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db';
import { ActivityModel } from '../models/Activity';
import { CommentModel } from '../models/Comment';
import { NotificationModel } from '../models/Notification';
import { ProjectModel } from '../models/Project';
import { SessionModel } from '../models/Session';
import { TaskModel } from '../models/Task';
import { UserModel } from '../models/User';
import type {
  ActivityRecord,
  CommentRecord,
  NotificationRecord,
  ProjectMember,
  ProjectRecord,
  PublicUser,
  SessionRecord,
  TaskRecord,
  UserRecord,
} from '../types';
import { embeddedStore } from './documentStore';
import { buildSeedData } from './seedData';

function genId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(8).toString('hex')}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _ignored, ...pub } = user;
  return pub;
}

function normalizeDoc<T extends { id: string }>(doc: unknown): T {
  const obj = doc as Record<string, unknown> & {
    _id?: mongoose.Types.ObjectId | string;
    createdAt?: Date | string;
    updatedAt?: Date | string;
    expiresAt?: Date | string;
    toObject?: () => Record<string, unknown>;
  };
  const plain = typeof obj.toObject === 'function' ? obj.toObject() : { ...obj };
  const id = plain._id ? String(plain._id) : String(plain.id ?? '');
  delete plain._id;
  delete plain.__v;
  if (plain.createdAt instanceof Date) plain.createdAt = plain.createdAt.toISOString();
  if (plain.updatedAt instanceof Date) plain.updatedAt = plain.updatedAt.toISOString();
  if (plain.expiresAt instanceof Date) plain.expiresAt = plain.expiresAt.toISOString();
  if (Array.isArray(plain.members)) {
    plain.members = plain.members.map((m) => {
      const mem = m as { userId: string; role: ProjectMember['role']; joinedAt?: Date | string };
      return {
        userId: String(mem.userId),
        role: mem.role,
        joinedAt: mem.joinedAt instanceof Date ? mem.joinedAt.toISOString() : String(mem.joinedAt ?? nowIso()),
      };
    });
  }
  return { ...plain, id } as T;
}

export async function initializeRepository(): Promise<void> {
  if (isMongoConnected()) {
    const userCount = await UserModel.countDocuments();
    if (userCount === 0) {
      await seedMongoDatabase();
    }
    return;
  }
  embeddedStore.init();
}

export async function seedMongoDatabase(): Promise<void> {
  const seed = buildSeedData();
  const userIdMap = new Map<string, string>();
  const projectIdMap = new Map<string, string>();
  const taskIdMap = new Map<string, string>();

  for (const u of seed.users) {
    const created = await UserModel.create({
      name: u.name,
      email: u.email,
      passwordHash: u.passwordHash,
      role: u.role,
      title: u.title,
      department: u.department,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      avatarColor: u.avatarColor,
    });
    userIdMap.set(u.id, String(created._id));
  }

  for (const p of seed.projects) {
    const created = await ProjectModel.create({
      name: p.name,
      key: p.key,
      description: p.description,
      status: p.status,
      startDate: p.startDate,
      deadline: p.deadline,
      accentColor: p.accentColor,
      ownerId: userIdMap.get(p.ownerId) ?? p.ownerId,
      members: p.members.map((m) => ({
        userId: userIdMap.get(m.userId) ?? m.userId,
        role: m.role,
        joinedAt: new Date(m.joinedAt),
      })),
    });
    projectIdMap.set(p.id, String(created._id));
  }

  for (const t of seed.tasks) {
    const created = await TaskModel.create({
      projectId: projectIdMap.get(t.projectId) ?? t.projectId,
      code: t.code,
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      assigneeId: t.assigneeId ? (userIdMap.get(t.assigneeId) ?? t.assigneeId) : null,
      reporterId: userIdMap.get(t.reporterId) ?? t.reporterId,
      dueDate: t.dueDate,
      order: t.order,
      tags: t.tags,
    });
    taskIdMap.set(t.id, String(created._id));
  }

  for (const c of seed.comments) {
    await CommentModel.create({
      taskId: taskIdMap.get(c.taskId) ?? c.taskId,
      projectId: projectIdMap.get(c.projectId) ?? c.projectId,
      authorId: userIdMap.get(c.authorId) ?? c.authorId,
      body: c.body,
    });
  }

  for (const n of seed.notifications) {
    await NotificationModel.create({
      userId: userIdMap.get(n.userId) ?? n.userId,
      actorId: n.actorId ? (userIdMap.get(n.actorId) ?? n.actorId) : null,
      projectId: n.projectId ? (projectIdMap.get(n.projectId) ?? n.projectId) : null,
      taskId: n.taskId ? (taskIdMap.get(n.taskId) ?? n.taskId) : null,
      type: n.type,
      title: n.title,
      message: n.message,
      read: n.read,
    });
  }

  for (const a of seed.activities) {
    await ActivityModel.create({
      projectId: projectIdMap.get(a.projectId) ?? a.projectId,
      taskId: a.taskId ? (taskIdMap.get(a.taskId) ?? a.taskId) : null,
      actorId: userIdMap.get(a.actorId) ?? a.actorId,
      action: a.action,
      summary: a.summary,
      meta: a.meta,
    });
  }
}

export const repository = {
  // --- Users ---
  async listUsers(): Promise<UserRecord[]> {
    if (isMongoConnected()) {
      const docs = await UserModel.find().sort({ name: 1 }).lean();
      return docs.map((d) => normalizeDoc<UserRecord>(d));
    }
    return [...embeddedStore.snapshot.users].sort((a, b) => a.name.localeCompare(b.name));
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? normalizeDoc<UserRecord>(doc) : null;
    }
    return embeddedStore.snapshot.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? normalizeDoc<UserRecord>(doc) : null;
    }
    return embeddedStore.snapshot.users.find((u) => u.id === id) ?? null;
  },

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserRecord> {
    if (isMongoConnected()) {
      const doc = await UserModel.create({
        ...input,
        email: input.email.trim().toLowerCase(),
      });
      return normalizeDoc<UserRecord>(doc);
    }
    const ts = nowIso();
    const record: UserRecord = {
      ...input,
      id: genId('usr'),
      email: input.email.trim().toLowerCase(),
      createdAt: ts,
      updatedAt: ts,
    };
    embeddedStore.snapshot.users.push(record);
    embeddedStore.persist();
    return record;
  },

  async updateUser(
    id: string,
    updates: Partial<Pick<UserRecord, 'name' | 'title' | 'department' | 'bio' | 'avatarUrl' | 'avatarColor' | 'passwordHash'>>
  ): Promise<UserRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' }).lean();
      return doc ? normalizeDoc<UserRecord>(doc) : null;
    }
    const idx = embeddedStore.snapshot.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    embeddedStore.snapshot.users[idx] = {
      ...embeddedStore.snapshot.users[idx],
      ...updates,
      updatedAt: nowIso(),
    };
    embeddedStore.persist();
    return embeddedStore.snapshot.users[idx];
  },

  // --- Sessions ---
  async createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<SessionRecord> {
    if (isMongoConnected()) {
      const doc = await SessionModel.create({ tokenHash, userId, expiresAt });
      return normalizeDoc<SessionRecord>(doc);
    }
    const record: SessionRecord = {
      id: genId('ses'),
      tokenHash,
      userId,
      expiresAt: expiresAt.toISOString(),
      createdAt: nowIso(),
    };
    // Prune expired sessions occasionally
    const nowMs = Date.now();
    embeddedStore.snapshot.sessions = embeddedStore.snapshot.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > nowMs
    );
    embeddedStore.snapshot.sessions.push(record);
    embeddedStore.persist();
    return record;
  },

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    if (isMongoConnected()) {
      const doc = await SessionModel.findOne({
        tokenHash,
        expiresAt: { $gt: new Date() },
      }).lean();
      return doc ? normalizeDoc<SessionRecord>(doc) : null;
    }
    const nowMs = Date.now();
    const match = embeddedStore.snapshot.sessions.find(
      (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > nowMs
    );
    return match ?? null;
  },

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    if (isMongoConnected()) {
      await SessionModel.deleteOne({ tokenHash });
      return;
    }
    embeddedStore.snapshot.sessions = embeddedStore.snapshot.sessions.filter(
      (s) => s.tokenHash !== tokenHash
    );
    embeddedStore.persist();
  },

  // --- Projects ---
  async listProjectsForUser(userId: string): Promise<ProjectRecord[]> {
    if (isMongoConnected()) {
      const docs = await ProjectModel.find({
        $or: [{ ownerId: userId }, { 'members.userId': userId }],
      })
        .sort({ updatedAt: -1 })
        .lean();
      return docs.map((d) => normalizeDoc<ProjectRecord>(d));
    }
    return embeddedStore.snapshot.projects
      .filter((p) => p.ownerId === userId || p.members.some((m) => m.userId === userId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async findProjectById(id: string): Promise<ProjectRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ProjectModel.findById(id).lean();
      return doc ? normalizeDoc<ProjectRecord>(doc) : null;
    }
    return embeddedStore.snapshot.projects.find((p) => p.id === id) ?? null;
  },

  async createProject(
    input: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ProjectRecord> {
    if (isMongoConnected()) {
      const doc = await ProjectModel.create({
        ...input,
        members: input.members.map((m) => ({
          userId: m.userId,
          role: m.role,
          joinedAt: new Date(m.joinedAt),
        })),
      });
      return normalizeDoc<ProjectRecord>(doc);
    }
    const ts = nowIso();
    const record: ProjectRecord = {
      ...input,
      id: genId('prj'),
      createdAt: ts,
      updatedAt: ts,
    };
    embeddedStore.snapshot.projects.unshift(record);
    embeddedStore.persist();
    return record;
  },

  async updateProject(
    id: string,
    updates: Partial<
      Pick<
        ProjectRecord,
        'name' | 'description' | 'status' | 'startDate' | 'deadline' | 'accentColor' | 'members'
      >
    >
  ): Promise<ProjectRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const payload = { ...updates } as Record<string, unknown>;
      if (updates.members) {
        payload.members = updates.members.map((m) => ({
          userId: m.userId,
          role: m.role,
          joinedAt: new Date(m.joinedAt),
        }));
      }
      const doc = await ProjectModel.findByIdAndUpdate(id, { $set: payload }, { returnDocument: 'after' }).lean();
      return doc ? normalizeDoc<ProjectRecord>(doc) : null;
    }
    const idx = embeddedStore.snapshot.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    embeddedStore.snapshot.projects[idx] = {
      ...embeddedStore.snapshot.projects[idx],
      ...updates,
      updatedAt: nowIso(),
    };
    embeddedStore.persist();
    return embeddedStore.snapshot.projects[idx];
  },

  async deleteProject(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return false;
      const deleted = await ProjectModel.findByIdAndDelete(id).lean();
      if (!deleted) return false;
      await Promise.all([
        TaskModel.deleteMany({ projectId: id }),
        CommentModel.deleteMany({ projectId: id }),
        NotificationModel.deleteMany({ projectId: id }),
        ActivityModel.deleteMany({ projectId: id }),
      ]);
      return true;
    }
    const before = embeddedStore.snapshot.projects.length;
    embeddedStore.snapshot.projects = embeddedStore.snapshot.projects.filter((p) => p.id !== id);
    if (embeddedStore.snapshot.projects.length === before) return false;
    embeddedStore.snapshot.tasks = embeddedStore.snapshot.tasks.filter((t) => t.projectId !== id);
    embeddedStore.snapshot.comments = embeddedStore.snapshot.comments.filter((c) => c.projectId !== id);
    embeddedStore.snapshot.notifications = embeddedStore.snapshot.notifications.filter(
      (n) => n.projectId !== id
    );
    embeddedStore.snapshot.activities = embeddedStore.snapshot.activities.filter(
      (a) => a.projectId !== id
    );
    embeddedStore.persist();
    return true;
  },

  // --- Tasks ---
  async listTasksByProjectIds(projectIds: string[]): Promise<TaskRecord[]> {
    if (projectIds.length === 0) return [];
    if (isMongoConnected()) {
      const docs = await TaskModel.find({ projectId: { $in: projectIds } })
        .sort({ order: 1, createdAt: -1 })
        .lean();
      return docs.map((d) => normalizeDoc<TaskRecord>(d));
    }
    const set = new Set(projectIds);
    return embeddedStore.snapshot.tasks
      .filter((t) => set.has(t.projectId))
      .sort((a, b) => a.order - b.order || b.createdAt.localeCompare(a.createdAt));
  },

  async findTaskById(id: string): Promise<TaskRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await TaskModel.findById(id).lean();
      return doc ? normalizeDoc<TaskRecord>(doc) : null;
    }
    return embeddedStore.snapshot.tasks.find((t) => t.id === id) ?? null;
  },

  async createTask(input: Omit<TaskRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<TaskRecord> {
    if (isMongoConnected()) {
      const doc = await TaskModel.create(input);
      return normalizeDoc<TaskRecord>(doc);
    }
    const ts = nowIso();
    const record: TaskRecord = {
      ...input,
      id: genId('tsk'),
      createdAt: ts,
      updatedAt: ts,
    };
    embeddedStore.snapshot.tasks.push(record);
    embeddedStore.persist();
    return record;
  },

  async updateTask(
    id: string,
    updates: Partial<
      Pick<
        TaskRecord,
        'title' | 'description' | 'status' | 'priority' | 'assigneeId' | 'dueDate' | 'order' | 'tags'
      >
    >
  ): Promise<TaskRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await TaskModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' }).lean();
      return doc ? normalizeDoc<TaskRecord>(doc) : null;
    }
    const idx = embeddedStore.snapshot.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    embeddedStore.snapshot.tasks[idx] = {
      ...embeddedStore.snapshot.tasks[idx],
      ...updates,
      updatedAt: nowIso(),
    };
    embeddedStore.persist();
    return embeddedStore.snapshot.tasks[idx];
  },

  async deleteTask(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return false;
      const deleted = await TaskModel.findByIdAndDelete(id).lean();
      if (!deleted) return false;
      await Promise.all([
        CommentModel.deleteMany({ taskId: id }),
        NotificationModel.deleteMany({ taskId: id }),
      ]);
      return true;
    }
    const before = embeddedStore.snapshot.tasks.length;
    embeddedStore.snapshot.tasks = embeddedStore.snapshot.tasks.filter((t) => t.id !== id);
    if (embeddedStore.snapshot.tasks.length === before) return false;
    embeddedStore.snapshot.comments = embeddedStore.snapshot.comments.filter((c) => c.taskId !== id);
    embeddedStore.snapshot.notifications = embeddedStore.snapshot.notifications.filter(
      (n) => n.taskId !== id
    );
    embeddedStore.persist();
    return true;
  },

  // --- Comments ---
  async listCommentsByTask(taskId: string): Promise<CommentRecord[]> {
    if (isMongoConnected()) {
      const docs = await CommentModel.find({ taskId }).sort({ createdAt: 1 }).lean();
      return docs.map((d) => normalizeDoc<CommentRecord>(d));
    }
    return embeddedStore.snapshot.comments
      .filter((c) => c.taskId === taskId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async createComment(
    input: Omit<CommentRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<CommentRecord> {
    if (isMongoConnected()) {
      const doc = await CommentModel.create(input);
      return normalizeDoc<CommentRecord>(doc);
    }
    const ts = nowIso();
    const record: CommentRecord = {
      ...input,
      id: genId('cmt'),
      createdAt: ts,
      updatedAt: ts,
    };
    embeddedStore.snapshot.comments.push(record);
    embeddedStore.persist();
    return record;
  },

  async deleteComment(id: string): Promise<CommentRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await CommentModel.findByIdAndDelete(id).lean();
      return doc ? normalizeDoc<CommentRecord>(doc) : null;
    }
    const idx = embeddedStore.snapshot.comments.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const [removed] = embeddedStore.snapshot.comments.splice(idx, 1);
    embeddedStore.persist();
    return removed;
  },

  // --- Notifications ---
  async listNotificationsForUser(userId: string): Promise<NotificationRecord[]> {
    if (isMongoConnected()) {
      const docs = await NotificationModel.find({ userId })
        .sort({ createdAt: -1 })
        .limit(80)
        .lean();
      return docs.map((d) => normalizeDoc<NotificationRecord>(d));
    }
    return embeddedStore.snapshot.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 80);
  },

  async createNotification(
    input: Omit<NotificationRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<NotificationRecord> {
    if (isMongoConnected()) {
      const doc = await NotificationModel.create(input);
      return normalizeDoc<NotificationRecord>(doc);
    }
    const ts = nowIso();
    const record: NotificationRecord = {
      ...input,
      id: genId('ntf'),
      createdAt: ts,
      updatedAt: ts,
    };
    embeddedStore.snapshot.notifications.unshift(record);
    embeddedStore.persist();
    return record;
  },

  async markNotificationRead(id: string, userId: string): Promise<NotificationRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await NotificationModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: { read: true } },
        { returnDocument: 'after' }
      ).lean();
      return doc ? normalizeDoc<NotificationRecord>(doc) : null;
    }
    const item = embeddedStore.snapshot.notifications.find(
      (n) => n.id === id && n.userId === userId
    );
    if (!item) return null;
    item.read = true;
    item.updatedAt = nowIso();
    embeddedStore.persist();
    return item;
  },

  async markAllNotificationsRead(userId: string): Promise<number> {
    if (isMongoConnected()) {
      const res = await NotificationModel.updateMany(
        { userId, read: false },
        { $set: { read: true } }
      );
      return res.modifiedCount;
    }
    let count = 0;
    const ts = nowIso();
    for (const n of embeddedStore.snapshot.notifications) {
      if (n.userId === userId && !n.read) {
        n.read = true;
        n.updatedAt = ts;
        count += 1;
      }
    }
    if (count > 0) embeddedStore.persist();
    return count;
  },

  // --- Activities ---
  async listActivities(projectIds: string[], taskId?: string, limit = 50): Promise<ActivityRecord[]> {
    if (projectIds.length === 0) return [];
    if (isMongoConnected()) {
      const filter: Record<string, unknown> = { projectId: { $in: projectIds } };
      if (taskId) filter.taskId = taskId;
      const docs = await ActivityModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      return docs.map((d) => normalizeDoc<ActivityRecord>(d));
    }
    const set = new Set(projectIds);
    return embeddedStore.snapshot.activities
      .filter((a) => set.has(a.projectId) && (!taskId || a.taskId === taskId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  },

  async createActivity(
    input: Omit<ActivityRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ActivityRecord> {
    if (isMongoConnected()) {
      const doc = await ActivityModel.create(input);
      return normalizeDoc<ActivityRecord>(doc);
    }
    const ts = nowIso();
    const record: ActivityRecord = {
      ...input,
      id: genId('act'),
      createdAt: ts,
      updatedAt: ts,
    };
    embeddedStore.snapshot.activities.unshift(record);
    embeddedStore.persist();
    return record;
  },
};
