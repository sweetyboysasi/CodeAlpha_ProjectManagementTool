import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { repository } from '../store/repository';

export async function listActivities(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const projects = await repository.listProjectsForUser(req.user!.id);
    const allowedIds = projects.map((p) => p.id);

    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : '';
    if (projectId && !allowedIds.includes(projectId)) {
      throw new AppError(403, 'You do not have access to this project.');
    }

    const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
    const rawLimit = Number.parseInt(String(req.query.limit ?? '60'), 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 150) : 60;

    const targetIds = projectId ? [projectId] : allowedIds;
    const activities = await repository.listActivities(targetIds, taskId, limit);

    res.json({ activities });
  } catch (err) {
    next(err);
  }
}
