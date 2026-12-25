import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { emitToProject, emitToUser } from '../socket';
import { repository } from '../store/repository';
import { canAccessProject, sanitizeText } from '../utils/metrics';

const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty.').max(2000),
});

export async function listTaskComments(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await repository.findTaskById(req.params.taskId);
    if (!task) throw new AppError(404, 'Task not found.');

    const project = await repository.findProjectById(task.projectId);
    if (!project || !canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this task.');
    }

    const comments = await repository.listCommentsByTask(task.id);
    res.json({ comments });
  } catch (err) {
    next(err);
  }
}

export async function createComment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await repository.findTaskById(req.params.taskId);
    if (!task) throw new AppError(404, 'Task not found.');

    const project = await repository.findProjectById(task.projectId);
    if (!project || !canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this task.');
    }

    const parsed = createCommentSchema.parse(req.body);
    const comment = await repository.createComment({
      taskId: task.id,
      projectId: project.id,
      authorId: req.user!.id,
      body: sanitizeText(parsed.body, 2000),
    });

    const activity = await repository.createActivity({
      projectId: project.id,
      taskId: task.id,
      actorId: req.user!.id,
      action: 'comment_added',
      summary: `${req.user!.name} commented on ${task.code}`,
      meta: { taskCode: task.code },
    });

    emitToProject(project.id, 'comment:created', comment);
    emitToProject(project.id, 'activity:created', activity);

    // Notify task assignee and reporter (excluding comment author)
    const recipients = new Set<string>();
    if (task.assigneeId && task.assigneeId !== req.user!.id) recipients.add(task.assigneeId);
    if (task.reporterId && task.reporterId !== req.user!.id) recipients.add(task.reporterId);

    for (const userId of recipients) {
      const notification = await repository.createNotification({
        userId,
        actorId: req.user!.id,
        projectId: project.id,
        taskId: task.id,
        type: 'comment',
        title: `New comment on ${task.code}`,
        message: `${req.user!.name} commented on "${task.title}".`,
        read: false,
      });
      emitToUser(userId, 'notification:created', notification);
    }

    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
}

export async function deleteComment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const removed = await repository.deleteComment(req.params.commentId);
    if (!removed) throw new AppError(404, 'Comment not found.');

    if (removed.authorId !== req.user!.id) {
      throw new AppError(403, 'You can only delete your own comments.');
    }

    emitToProject(removed.projectId, 'comment:deleted', {
      commentId: removed.id,
      taskId: removed.taskId,
    });

    res.json({ message: 'Comment deleted.', commentId: removed.id });
  } catch (err) {
    next(err);
  }
}
