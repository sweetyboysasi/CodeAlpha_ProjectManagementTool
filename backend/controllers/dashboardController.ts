import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { repository } from '../store/repository';
import {
  computeDashboardMetrics,
  computeProjectProgress,
  getUpcomingDeadlines,
} from '../utils/metrics';

export async function getDashboard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const projects = await repository.listProjectsForUser(userId);
    const projectIds = projects.map((p) => p.id);
    const tasks = await repository.listTasksByProjectIds(projectIds);
    const activities = await repository.listActivities(projectIds, undefined, 12);

    const metrics = computeDashboardMetrics(projects, tasks);
    const upcomingDeadlines = getUpcomingDeadlines(tasks, 21).slice(0, 8);

    const projectSummaries = projects.map((project) => {
      const projectTasks = tasks.filter((t) => t.projectId === project.id);
      return {
        ...project,
        progress: computeProjectProgress(projectTasks),
      };
    });

    res.json({
      metrics,
      upcomingDeadlines,
      recentActivities: activities,
      projects: projectSummaries,
    });
  } catch (err) {
    next(err);
  }
}
