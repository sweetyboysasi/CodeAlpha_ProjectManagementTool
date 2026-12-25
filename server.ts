import http from 'http';
import fs from 'fs';
import path from 'path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { connectDatabase } from './backend/config/db';
import { env } from './backend/config/env';
import { errorHandler } from './backend/middleware/errorHandler';
import { createRateLimiter } from './backend/middleware/rateLimit';
import authRoutes from './backend/routes/authRoutes';
import projectRoutes from './backend/routes/projectRoutes';
import taskRoutes from './backend/routes/taskRoutes';
import userRoutes from './backend/routes/userRoutes';
import {
  activityRouter,
  dashboardRouter,
  notificationRouter,
} from './backend/routes/workspaceRoutes';
import { initSocketServer } from './backend/socket';
import { initializeRepository } from './backend/store/repository';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await initializeRepository();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers tuned for embedded preview compatibility
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
    })
  );

  // Explicit CORS without wildcard on credentialed endpoints
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.length > 0) {
          return callback(null, env.corsOrigins.includes(origin));
        }
        return callback(null, true);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Global API rate limiter
  app.use(
    '/api',
    createRateLimiter({
      windowMs: 60 * 1000,
      max: 240,
      message: 'Too many requests. Please slow down and try again shortly.',
    })
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'TASKORA' });
  });

  // REST API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/projects', projectRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/activities', activityRouter);

  // Unknown API routes return clean 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  // Serve Vite dev middleware in development or built dist/ in production
  const isProduction = env.isProd && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(`[TASKORA] Server running at http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[TASKORA] Failed to start server:', err);
  process.exit(1);
});
