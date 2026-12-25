import bcrypt from 'bcryptjs';
import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { getOnlineUserIds } from '../socket';
import { repository, toPublicUser } from '../store/repository';
import { isSafeUrl, sanitizeText, validatePasswordStrength } from '../utils/metrics';

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
  title: z.string().trim().max(100).optional(),
  department: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(400).optional(),
  avatarUrl: z.string().trim().max(400).optional(),
  avatarColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format.')
    .optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export async function listUsers(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const users = await repository.listUsers();
    const online = new Set(getOnlineUserIds());
    res.json({
      users: users.map((u) => ({
        ...toPublicUser(u),
        online: online.has(u.id),
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const parsed = updateProfileSchema.parse(req.body);

    if (parsed.avatarUrl && !isSafeUrl(parsed.avatarUrl)) {
      throw new AppError(400, 'Avatar URL must use http, https, or a local path.');
    }

    const updated = await repository.updateUser(userId, {
      ...(parsed.name !== undefined ? { name: sanitizeText(parsed.name, 100) } : {}),
      ...(parsed.title !== undefined ? { title: sanitizeText(parsed.title, 100) } : {}),
      ...(parsed.department !== undefined ? { department: sanitizeText(parsed.department, 80) } : {}),
      ...(parsed.bio !== undefined ? { bio: sanitizeText(parsed.bio, 400) } : {}),
      ...(parsed.avatarUrl !== undefined ? { avatarUrl: parsed.avatarUrl } : {}),
      ...(parsed.avatarColor !== undefined ? { avatarColor: parsed.avatarColor } : {}),
    });

    if (!updated) {
      throw new AppError(404, 'Account not found.');
    }

    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const parsed = changePasswordSchema.parse(req.body);

    const strength = validatePasswordStrength(parsed.newPassword);
    if (!strength.valid) {
      throw new AppError(400, strength.message ?? 'Password is too weak.');
    }

    const user = await repository.findUserById(userId);
    if (!user) {
      throw new AppError(404, 'Account not found.');
    }

    const match = await bcrypt.compare(parsed.currentPassword, user.passwordHash);
    if (!match) {
      throw new AppError(400, 'Current password is incorrect.');
    }

    const newHash = await bcrypt.hash(parsed.newPassword, 10);
    await repository.updateUser(userId, { passwordHash: newHash });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}
