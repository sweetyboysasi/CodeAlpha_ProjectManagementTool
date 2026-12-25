import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { emitToProject, emitToUser } from '../socket';
import { repository } from '../store/repository';
import {
  canAccessProject,
  nextTaskCode,
  sanitizeText,
  STATUS_LABELS,
} from '../utils/metrics';

const createTaskSchema = z.object({
  projectId: z.string().min(1, 'Please select a project.'),
  title: z.string().trim().min(2, 'Task title must be at least 2 characters.').max(180),
  description: z.string().trim().max(3000).optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'completed']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.'),
  tags: z.array(z.string().trim().max(24)).max(6).optional(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(3000).optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'completed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  order: z.number().int().min(0).max(10000).optional(),
  tags: z.array(z.string().trim().max(24)).max(6).optional(),
});

export async function listTasks(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const projectIdFilter = typeof req.query.projectId === 'string' ? req.query.projectId : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const priorityFilter = typeof req.query.priority === 'string' ? req.query.priority : '';
    const assigneeFilter = typeof req.query.assigneeId === 'string' ? req.query.assigneeId : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const projects = await repository.listProjectsForUser(userId);
    const allowedIds = projects.map((p) => p.id);

    if (projectIdFilter && !allowedIds.includes(projectIdFilter)) {
      throw new AppError(403, 'You do not have access to that project.');
    }

    const queryIds = projectIdFilter ? [projectIdFilter] : allowedIds;
    let tasks = await repository.listTasksByProjectIds(queryIds);

    if (statusFilter && statusFilter !== 'all') {
      tasks = tasks.filter((t) => t.status === statusFilter);
    }
    if (priorityFilter && priorityFilter !== 'all') {
      tasks = tasks.filter((t) => t.priority === priorityFilter);
    }
    if (assigneeFilter && assigneeFilter !== 'all') {
      tasks = tasks.filter((t) => (assigneeFilter === 'unassigned' ? !t.assigneeId : t.assigneeId === assigneeFilter));
    }
    if (search) {
      tasks = tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.code.toLowerCase().includes(search)
      );
    }

    res.json({ tasks });
  } catch (err) {
    next(err);
  }
}

export async function getTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await repository.findTaskById(req.params.id);
    if (!task) throw new AppError(404, 'Task not found.');

    const project = await repository.findProjectById(task.projectId);
    if (!project || !canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this task.');
    }

    const [comments, activities] = await Promise.all([
      repository.listCommentsByTask(task.id),
      repository.listActivities([project.id], task.id, 30),
    ]);

    res.json({ task, comments, activities });
  } catch (err) {
    next(err);
  }
}

export async function createTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createTaskSchema.parse(req.body);
    const project = await repository.findProjectById(parsed.projectId);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this project.');
    }

    const assigneeId = parsed.assigneeId || null;
    if (assigneeId && !project.members.some((m) => m.userId === assigneeId)) {
      throw new AppError(400, 'Assignee must be a member of this project.');
    }

    const existingTasks = await repository.listTasksByProjectIds([project.id]);
    const columnCount = existingTasks.filter((t) => t.status === parsed.status).length;
    const code = nextTaskCode(
      project.key,
      existingTasks.map((t) => t.code)
    );

    const task = await repository.createTask({
      projectId: project.id,
      code,
      title: sanitizeText(parsed.title, 180),
      description: sanitizeText(parsed.description ?? '', 3000),
      status: parsed.status,
      priority: parsed.priority,
      assigneeId,
      reporterId: req.user!.id,
      dueDate: parsed.dueDate,
      order: columnCount,
      tags: (parsed.tags ?? []).map((tag) => sanitizeText(tag, 24)).filter(Boolean),
    });

    const activity = await repository.createActivity({
      projectId: project.id,
      taskId: task.id,
      actorId: req.user!.id,
      action: 'task_created',
      summary: `${req.user!.name} created ${task.code}: "${task.title}"`,
      meta: { taskCode: task.code, status: STATUS_LABELS[task.status] },
    });

    emitToProject(project.id, 'task:created', task);
    emitToProject(project.id, 'activity:created', activity);

    if (assigneeId && assigneeId !== req.user!.id) {
      const notification = await repository.createNotification({
        userId: assigneeId,
        actorId: req.user!.id,
        projectId: project.id,
        taskId: task.id,
        type: 'assignment',
        title: `Assigned to ${task.code}`,
        message: `${req.user!.name} assigned you "${task.title}" in ${project.name}.`,
        read: false,
      });
      emitToUser(assigneeId, 'notification:created', notification);
    }

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
}

export async function updateTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const existing = await repository.findTaskById(req.params.id);
    if (!existing) throw new AppError(404, 'Task not found.');

    const project = await repository.findProjectById(existing.projectId);
    if (!project || !canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this task.');
    }

    const parsed = updateTaskSchema.parse(req.body);
    if (
      parsed.assigneeId !== undefined &&
      parsed.assigneeId !== null &&
      !project.members.some((m) => m.userId === parsed.assigneeId)
    ) {
      throw new AppError(400, 'Assignee must be a member of this project.');
    }

    const updated = await repository.updateTask(existing.id, {
      ...(parsed.title !== undefined ? { title: sanitizeText(parsed.title, 180) } : {}),
      ...(parsed.description !== undefined ? { description: sanitizeText(parsed.description, 3000) } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      ...(parsed.priority !== undefined ? { priority: parsed.priority } : {}),
      ...(parsed.assigneeId !== undefined ? { assigneeId: parsed.assigneeId } : {}),
      ...(parsed.dueDate !== undefined ? { dueDate: parsed.dueDate } : {}),
      ...(parsed.order !== undefined ? { order: parsed.order } : {}),
      ...(parsed.tags !== undefined
        ? { tags: parsed.tags.map((t) => sanitizeText(t, 24)).filter(Boolean) }
        : {}),
    });

    if (!updated) throw new AppError(404, 'Task not found.');

    emitToProject(project.id, 'task:updated', updated);

    // Record meaningful activities & notifications
    const statusChanged = parsed.status !== undefined && parsed.status !== existing.status;
    const assigneeChanged =
      parsed.assigneeId !== undefined && parsed.assigneeId !== existing.assigneeId;

    if (statusChanged) {
      const activity = await repository.createActivity({
        projectId: project.id,
        taskId: updated.id,
        actorId: req.user!.id,
        action: 'task_moved',
        summary: `${req.user!.name} moved ${updated.code} from ${STATUS_LABELS[existing.status]} to ${STATUS_LABELS[updated.status]}`,
        meta: {
          taskCode: updated.code,
          from: STATUS_LABELS[existing.status],
          to: STATUS_LABELS[updated.status],
        },
      });
      emitToProject(project.id, 'activity:created', activity);

      if (updated.assigneeId && updated.assigneeId !== req.user!.id) {
        const notification = await repository.createNotification({
          userId: updated.assigneeId,
          actorId: req.user!.id,
          projectId: project.id,
          taskId: updated.id,
          type: 'task_update',
          title: `${updated.code} moved to ${STATUS_LABELS[updated.status]}`,
          message: `${req.user!.name} updated the status of "${updated.title}".`,
          read: false,
        });
        emitToUser(updated.assigneeId, 'notification:created', notification);
      }
    }

    if (assigneeChanged && updated.assigneeId) {
      const assigneeUser = await repository.findUserById(updated.assigneeId);
      const activity = await repository.createActivity({
        projectId: project.id,
        taskId: updated.id,
        actorId: req.user!.id,
        action: 'task_assigned',
        summary: `${req.user!.name} assigned ${updated.code} to ${assigneeUser?.name ?? 'a member'}`,
        meta: { taskCode: updated.code, assignee: assigneeUser?.name ?? 'Member' },
      });
      emitToProject(project.id, 'activity:created', activity);

      if (updated.assigneeId !== req.user!.id) {
        const notification = await repository.createNotification({
          userId: updated.assigneeId,
          actorId: req.user!.id,
          projectId: project.id,
          taskId: updated.id,
          type: 'assignment',
          title: `Assigned to ${updated.code}`,
          message: `${req.user!.name} assigned you "${updated.title}" in ${project.name}.`,
          read: false,
        });
        emitToUser(updated.assigneeId, 'notification:created', notification);
      }
    }

    if (!statusChanged && !assigneeChanged) {
      const activity = await repository.createActivity({
        projectId: project.id,
        taskId: updated.id,
        actorId: req.user!.id,
        action: 'task_updated',
        summary: `${req.user!.name} updated ${updated.code}: "${updated.title}"`,
        meta: { taskCode: updated.code },
      });
      emitToProject(project.id, 'activity:created', activity);

      if (updated.assigneeId && updated.assigneeId !== req.user!.id) {
        const notification = await repository.createNotification({
          userId: updated.assigneeId,
          actorId: req.user!.id,
          projectId: project.id,
          taskId: updated.id,
          type: 'task_update',
          title: `${updated.code} updated`,
          message: `${req.user!.name} updated details on "${updated.title}".`,
          read: false,
        });
        emitToUser(updated.assigneeId, 'notification:created', notification);
      }
    }

    res.json({ task: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const existing = await repository.findTaskById(req.params.id);
    if (!existing) throw new AppError(404, 'Task not found.');

    const project = await repository.findProjectById(existing.projectId);
    if (!project || !canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this task.');
    }

    const ok = await repository.deleteTask(existing.id);
    if (!ok) throw new AppError(404, 'Task not found.');

    const activity = await repository.createActivity({
      projectId: project.id,
      taskId: null,
      actorId: req.user!.id,
      action: 'task_deleted',
      summary: `${req.user!.name} deleted ${existing.code}: "${existing.title}"`,
      meta: { taskCode: existing.code },
    });

    emitToProject(project.id, 'task:deleted', { taskId: existing.id, projectId: project.id });
    emitToProject(project.id, 'activity:created', activity);

    res.json({ message: 'Task deleted successfully.', taskId: existing.id });
  } catch (err) {
    next(err);
  }
}
