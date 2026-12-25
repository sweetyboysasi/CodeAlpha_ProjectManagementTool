import { Router } from 'express';
import { listActivities } from '../controllers/activityController';
import { getDashboard } from '../controllers/dashboardController';
import {
  listNotifications,
  markAllRead,
  markRead,
} from '../controllers/notificationController';
import { requireAuth } from '../middleware/auth';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);
dashboardRouter.get('/', getDashboard);

export const notificationRouter = Router();
notificationRouter.use(requireAuth);
notificationRouter.get('/', listNotifications);
notificationRouter.patch('/read-all', markAllRead);
notificationRouter.patch('/:id/read', markRead);

export const activityRouter = Router();
activityRouter.use(requireAuth);
activityRouter.get('/', listActivities);
