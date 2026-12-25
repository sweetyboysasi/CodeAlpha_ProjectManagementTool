import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import {
  clearSessionCookie,
  createRawSessionToken,
  hashSessionToken,
  setSessionCookie,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { repository, toPublicUser } from '../store/repository';
import { sanitizeText, validatePasswordStrength } from '../utils/metrics';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  title: z.string().trim().max(100).optional(),
  department: z.string().trim().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

const AVATAR_PALETTE = ['#1D4ED8', '#0F766E', '#4338CA', '#B45309', '#BE123C', '#334155'];

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = registerSchema.parse(req.body);
    const strength = validatePasswordStrength(parsed.password);
    if (!strength.valid) {
      throw new AppError(400, strength.message ?? 'Password is too weak.');
    }

    const email = parsed.email.toLowerCase();
    const existing = await repository.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const color = AVATAR_PALETTE[email.length % AVATAR_PALETTE.length];

    const user = await repository.createUser({
      name: sanitizeText(parsed.name, 100),
      email,
      passwordHash,
      role: 'member',
      title: parsed.title ? sanitizeText(parsed.title, 100) : 'Team Member',
      department: parsed.department ? sanitizeText(parsed.department, 80) : 'Product & Engineering',
      bio: '',
      avatarUrl: '',
      avatarColor: color,
    });

    const rawToken = createRawSessionToken();
    const expiresAt = new Date(Date.now() + env.sessionTtlMs);
    await repository.createSession(hashSessionToken(rawToken), user.id, expiresAt);
    setSessionCookie(req, res, rawToken);

    res.status(201).json({
      user: toPublicUser(user),
      token: rawToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const user = await repository.findUserByEmail(email);
    if (!user) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const match = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!match) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const rawToken = createRawSessionToken();
    const expiresAt = new Date(Date.now() + env.sessionTtlMs);
    await repository.createSession(hashSessionToken(rawToken), user.id, expiresAt);
    setSessionCookie(req, res, rawToken);

    res.json({
      user: toPublicUser(user),
      token: rawToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.sessionToken) {
      await repository.deleteSessionByTokenHash(hashSessionToken(req.sessionToken));
    }
    clearSessionCookie(req, res);
    res.json({ message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({ user: req.user });
}

export async function getSession(req: Request, res: Response): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearer =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const cookieToken =
      typeof req.cookies?.[env.sessionCookieName] === 'string'
        ? req.cookies[env.sessionCookieName].trim()
        : '';
    const rawToken = bearer || cookieToken;
    if (!rawToken) {
      res.json({ authenticated: false, user: null });
      return;
    }

    const session = await repository.findSessionByTokenHash(hashSessionToken(rawToken));
    if (!session) {
      res.json({ authenticated: false, user: null });
      return;
    }

    const user = await repository.findUserById(session.userId);
    if (!user) {
      res.json({ authenticated: false, user: null });
      return;
    }

    res.json({ authenticated: true, user: toPublicUser(user) });
  } catch {
    res.json({ authenticated: false, user: null });
  }
}
