import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { repository } from '../store/repository';

export async function listNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const notifications = await repository.listNotificationsForUser(req.user!.id);
    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function markRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updated = await repository.markNotificationRead(req.params.id, req.user!.id);
    if (!updated) throw new AppError(404, 'Notification not found.');
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
}

export async function markAllRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updatedCount = await repository.markAllNotificationsRead(req.user!.id);
    res.json({ updatedCount });
  } catch (err) {
    next(err);
  }
}
