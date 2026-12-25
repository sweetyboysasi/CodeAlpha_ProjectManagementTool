import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { emitToProject, emitToUser, emitToUsers } from '../socket';
import { repository } from '../store/repository';
import {
  canAccessProject,
  canManageProject,
  computeProjectProgress,
  generateProjectKey,
  sanitizeText,
} from '../utils/metrics';

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters.').max(120),
  description: z.string().trim().max(1000).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD.'),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Deadline must be YYYY-MM-DD.'),
  status: z.enum(['active', 'on_hold', 'completed']).optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  memberIds: z.array(z.string()).optional(),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(['active', 'on_hold', 'completed']).optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

const addMemberSchema = z.object({
  userId: z.string().min(1).optional(),
  email: z.string().trim().email().optional(),
  role: z.enum(['lead', 'member']).default('member'),
});

export async function listProjects(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const projects = await repository.listProjectsForUser(userId);
    const tasks = await repository.listTasksByProjectIds(projects.map((p) => p.id));

    const enriched = projects.map((project) => {
      const projectTasks = tasks.filter((t) => t.projectId === project.id);
      return {
        ...project,
        progress: computeProjectProgress(projectTasks),
      };
    });

    res.json({ projects: enriched });
  } catch (err) {
    next(err);
  }
}

export async function getProject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await repository.findProjectById(req.params.id);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!canAccessProject(project, req.user!.id)) {
      throw new AppError(403, 'You do not have access to this project.');
    }

    const tasks = await repository.listTasksByProjectIds([project.id]);
    const activities = await repository.listActivities([project.id], undefined, 40);

    res.json({
      project: {
        ...project,
        progress: computeProjectProgress(tasks),
      },
      tasks,
      activities,
    });
  } catch (err) {
    next(err);
  }
}

export async function createProject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createProjectSchema.parse(req.body);
    if (parsed.deadline < parsed.startDate) {
      throw new AppError(400, 'Deadline must be on or after the start date.');
    }

    const user = req.user!;
    const now = new Date().toISOString();
    const members: { userId: string; role: 'owner' | 'lead' | 'member'; joinedAt: string }[] = [
      { userId: user.id, role: 'owner', joinedAt: now },
    ];

    if (parsed.memberIds && parsed.memberIds.length > 0) {
      const allUsers = await repository.listUsers();
      const validIds = new Set(allUsers.map((u) => u.id));
      for (const mId of parsed.memberIds) {
        if (mId !== user.id && validIds.has(mId) && !members.some((m) => m.userId === mId)) {
          members.push({ userId: mId, role: 'member', joinedAt: now });
        }
      }
    }

    const project = await repository.createProject({
      name: sanitizeText(parsed.name, 120),
      key: generateProjectKey(parsed.name),
      description: sanitizeText(parsed.description ?? '', 1000),
      status: parsed.status ?? 'active',
      startDate: parsed.startDate,
      deadline: parsed.deadline,
      accentColor: parsed.accentColor ?? '#1D4ED8',
      ownerId: user.id,
      members,
    });

    const activity = await repository.createActivity({
      projectId: project.id,
      taskId: null,
      actorId: user.id,
      action: 'project_created',
      summary: `${user.name} created project "${project.name}"`,
      meta: { projectName: project.name },
    });

    for (const member of members) {
      if (member.userId === user.id) continue;
      const notification = await repository.createNotification({
        userId: member.userId,
        actorId: user.id,
        projectId: project.id,
        taskId: null,
        type: 'project_invite',
        title: `Added to ${project.name}`,
        message: `${user.name} added you to the "${project.name}" project workspace.`,
        read: false,
      });
      emitToUser(member.userId, 'notification:created', notification);
    }

    const enriched = {
      ...project,
      progress: { total: 0, completed: 0, percent: 0 },
    };

    emitToUsers(
      members.map((m) => m.userId),
      'project:created',
      enriched
    );
    emitToProject(project.id, 'activity:created', activity);

    res.status(201).json({ project: enriched });
  } catch (err) {
    next(err);
  }
}

export async function updateProject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await repository.findProjectById(req.params.id);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!canManageProject(project, req.user!.id)) {
      throw new AppError(403, 'Only project owners and leads can edit project settings.');
    }

    const parsed = updateProjectSchema.parse(req.body);
    const nextStart = parsed.startDate ?? project.startDate;
    const nextDeadline = parsed.deadline ?? project.deadline;
    if (nextDeadline < nextStart) {
      throw new AppError(400, 'Deadline must be on or after the start date.');
    }

    const updated = await repository.updateProject(project.id, {
      ...(parsed.name !== undefined ? { name: sanitizeText(parsed.name, 120) } : {}),
      ...(parsed.description !== undefined ? { description: sanitizeText(parsed.description, 1000) } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      ...(parsed.startDate !== undefined ? { startDate: parsed.startDate } : {}),
      ...(parsed.deadline !== undefined ? { deadline: parsed.deadline } : {}),
      ...(parsed.accentColor !== undefined ? { accentColor: parsed.accentColor } : {}),
    });

    if (!updated) throw new AppError(404, 'Project not found.');

    const tasks = await repository.listTasksByProjectIds([updated.id]);
    const enriched = { ...updated, progress: computeProjectProgress(tasks) };

    const activity = await repository.createActivity({
      projectId: updated.id,
      taskId: null,
      actorId: req.user!.id,
      action: 'project_updated',
      summary: `${req.user!.name} updated project "${updated.name}"`,
      meta: { projectName: updated.name },
    });

    emitToUsers(
      updated.members.map((m) => m.userId),
      'project:updated',
      enriched
    );
    emitToProject(updated.id, 'activity:created', activity);

    res.json({ project: enriched });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await repository.findProjectById(req.params.id);
    if (!project) throw new AppError(404, 'Project not found.');
    if (project.ownerId !== req.user!.id) {
      throw new AppError(403, 'Only the project owner can delete this project.');
    }

    const memberIds = project.members.map((m) => m.userId);
    const ok = await repository.deleteProject(project.id);
    if (!ok) throw new AppError(404, 'Project not found.');

    emitToUsers(memberIds, 'project:deleted', { projectId: project.id });

    res.json({ message: 'Project deleted successfully.', projectId: project.id });
  } catch (err) {
    next(err);
  }
}

export async function addProjectMember(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await repository.findProjectById(req.params.id);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!canManageProject(project, req.user!.id)) {
      throw new AppError(403, 'Only project owners and leads can add members.');
    }

    const parsed = addMemberSchema.parse(req.body);
    let targetUser = null;
    if (parsed.userId) {
      targetUser = await repository.findUserById(parsed.userId);
    } else if (parsed.email) {
      targetUser = await repository.findUserByEmail(parsed.email);
    }

    if (!targetUser) {
      throw new AppError(404, 'No registered team member matches that selection.');
    }

    if (project.members.some((m) => m.userId === targetUser.id)) {
      throw new AppError(409, `${targetUser.name} is already a member of this project.`);
    }

    const nextMembers = [
      ...project.members,
      { userId: targetUser.id, role: parsed.role, joinedAt: new Date().toISOString() },
    ];

    const updated = await repository.updateProject(project.id, { members: nextMembers });
    if (!updated) throw new AppError(404, 'Project not found.');

    const tasks = await repository.listTasksByProjectIds([updated.id]);
    const enriched = { ...updated, progress: computeProjectProgress(tasks) };

    const activity = await repository.createActivity({
      projectId: updated.id,
      taskId: null,
      actorId: req.user!.id,
      action: 'member_added',
      summary: `${req.user!.name} added ${targetUser.name} to ${updated.name}`,
      meta: { memberName: targetUser.name },
    });

    const notification = await repository.createNotification({
      userId: targetUser.id,
      actorId: req.user!.id,
      projectId: updated.id,
      taskId: null,
      type: 'project_invite',
      title: `Added to ${updated.name}`,
      message: `${req.user!.name} invited you to collaborate on "${updated.name}".`,
      read: false,
    });

    emitToUsers(
      updated.members.map((m) => m.userId),
      'project:updated',
      enriched
    );
    emitToUser(targetUser.id, 'project:created', enriched);
    emitToUser(targetUser.id, 'notification:created', notification);
    emitToProject(updated.id, 'activity:created', activity);

    res.status(201).json({ project: enriched });
  } catch (err) {
    next(err);
  }
}

export async function removeProjectMember(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await repository.findProjectById(req.params.id);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!canManageProject(project, req.user!.id)) {
      throw new AppError(403, 'Only project owners and leads can remove members.');
    }

    const memberUserId = req.params.userId;
    if (memberUserId === project.ownerId) {
      throw new AppError(400, 'The project owner cannot be removed.');
    }

    const exists = project.members.some((m) => m.userId === memberUserId);
    if (!exists) throw new AppError(404, 'Member is not part of this project.');

    const targetUser = await repository.findUserById(memberUserId);
    const nextMembers = project.members.filter((m) => m.userId !== memberUserId);
    const updated = await repository.updateProject(project.id, { members: nextMembers });
    if (!updated) throw new AppError(404, 'Project not found.');

    const tasks = await repository.listTasksByProjectIds([updated.id]);
    const enriched = { ...updated, progress: computeProjectProgress(tasks) };

    const activity = await repository.createActivity({
      projectId: updated.id,
      taskId: null,
      actorId: req.user!.id,
      action: 'member_removed',
      summary: `${req.user!.name} removed ${targetUser?.name ?? 'a member'} from ${updated.name}`,
      meta: { memberName: targetUser?.name ?? 'Member' },
    });

    emitToUsers(
      updated.members.map((m) => m.userId),
      'project:updated',
      enriched
    );
    emitToUser(memberUserId, 'project:deleted', { projectId: project.id });
    emitToProject(updated.id, 'activity:created', activity);

    res.json({ project: enriched });
  } catch (err) {
    next(err);
  }
}
