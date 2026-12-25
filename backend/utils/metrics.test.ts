import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessProject,
  canManageProject,
  computeDashboardMetrics,
  computeProjectProgress,
  daysUntilDue,
  generateProjectKey,
  getUpcomingDeadlines,
  isSafeUrl,
  isTaskOverdue,
  nextTaskCode,
  validatePasswordStrength,
} from './metrics';

const FIXED_NOW = new Date('2026-06-10T12:00:00Z');

test('isTaskOverdue ignores completed tasks and detects past dates', () => {
  assert.equal(isTaskOverdue({ dueDate: '2026-06-09', status: 'todo' }, FIXED_NOW), true);
  assert.equal(isTaskOverdue({ dueDate: '2026-06-09', status: 'completed' }, FIXED_NOW), false);
  assert.equal(isTaskOverdue({ dueDate: '2026-06-10', status: 'in_progress' }, FIXED_NOW), false);
  assert.equal(isTaskOverdue({ dueDate: '2026-06-12', status: 'review' }, FIXED_NOW), false);
});

test('daysUntilDue calculates signed day offsets accurately', () => {
  assert.equal(daysUntilDue('2026-06-10', FIXED_NOW), 0);
  assert.equal(daysUntilDue('2026-06-13', FIXED_NOW), 3);
  assert.equal(daysUntilDue('2026-06-08', FIXED_NOW), -2);
  assert.equal(daysUntilDue('not-a-date', FIXED_NOW), null);
});

test('computeDashboardMetrics aggregates counts, overdue tasks, and completion rate', () => {
  const projects = [
    { status: 'active' as const },
    { status: 'completed' as const },
    { status: 'active' as const },
  ];
  const tasks = [
    { status: 'todo' as const, priority: 'high' as const, dueDate: '2026-06-08' }, // overdue
    { status: 'in_progress' as const, priority: 'critical' as const, dueDate: '2026-06-11' },
    { status: 'review' as const, priority: 'medium' as const, dueDate: '2026-06-14' },
    { status: 'completed' as const, priority: 'low' as const, dueDate: '2026-06-01' },
  ];

  const metrics = computeDashboardMetrics(projects, tasks, FIXED_NOW);
  assert.equal(metrics.totalProjects, 3);
  assert.equal(metrics.activeProjects, 2);
  assert.equal(metrics.totalTasks, 4);
  assert.equal(metrics.completedTasks, 1);
  assert.equal(metrics.pendingTasks, 3);
  assert.equal(metrics.overdueTasks, 1);
  assert.equal(metrics.completionRate, 25);
  assert.equal(metrics.statusBreakdown.todo, 1);
  assert.equal(metrics.priorityBreakdown.critical, 1);
});

test('getUpcomingDeadlines excludes completed and far-future tasks and sorts by date then priority', () => {
  const makeTask = (id: string, dueDate: string, status: 'todo' | 'completed', priority: 'low' | 'high' | 'critical') => ({
    id,
    projectId: 'p1',
    code: id,
    title: id,
    description: '',
    status,
    priority,
    assigneeId: null,
    reporterId: 'u1',
    dueDate,
    order: 0,
    tags: [],
    createdAt: '2026-06-01T00:00:00Z',
    updatedAt: '2026-06-01T00:00:00Z',
  });

  const upcoming = getUpcomingDeadlines(
    [
      makeTask('far', '2026-07-30', 'todo', 'critical'),
      makeTask('done', '2026-06-11', 'completed', 'critical'),
      makeTask('t-low', '2026-06-12', 'todo', 'low'),
      makeTask('t-crit', '2026-06-12', 'todo', 'critical'),
      makeTask('overdue', '2026-06-09', 'todo', 'high'),
    ],
    14,
    FIXED_NOW
  );

  assert.deepEqual(
    upcoming.map((t) => t.id),
    ['overdue', 't-crit', 't-low']
  );
});

test('computeProjectProgress handles empty and mixed task lists', () => {
  assert.deepEqual(computeProjectProgress([]), { total: 0, completed: 0, percent: 0 });
  assert.deepEqual(
    computeProjectProgress([
      { status: 'completed' },
      { status: 'todo' },
      { status: 'completed' },
      { status: 'review' },
    ]),
    { total: 4, completed: 2, percent: 50 }
  );
});

test('generateProjectKey and nextTaskCode build readable unique codes', () => {
  assert.equal(generateProjectKey('Client Portal Redesign'), 'CPR');
  assert.equal(generateProjectKey('Phoenix'), 'PHOE');
  assert.equal(nextTaskCode('CPR', ['CPR-1', 'CPR-4', 'OTHER-9']), 'CPR-5');
  assert.equal(nextTaskCode('NEW', []), 'NEW-1');
});

test('project RBAC helpers restrict access and management properly', () => {
  const project = {
    ownerId: 'u-owner',
    members: [
      { userId: 'u-owner', role: 'owner' as const, joinedAt: '' },
      { userId: 'u-lead', role: 'lead' as const, joinedAt: '' },
      { userId: 'u-mem', role: 'member' as const, joinedAt: '' },
    ],
  };

  assert.equal(canAccessProject(project, 'u-mem'), true);
  assert.equal(canAccessProject(project, 'u-stranger'), false);
  assert.equal(canManageProject(project, 'u-owner'), true);
  assert.equal(canManageProject(project, 'u-lead'), true);
  assert.equal(canManageProject(project, 'u-mem'), false);
});

test('isSafeUrl blocks javascript and data schemes', () => {
  assert.equal(isSafeUrl('https://example.com/a.png'), true);
  assert.equal(isSafeUrl('/src/assets/images/avatar.jpg'), true);
  assert.equal(isSafeUrl('//evil.example/x.js'), false);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>'), false);
});

test('validatePasswordStrength enforces minimum length and character mix', () => {
  assert.equal(validatePasswordStrength('short1').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('123456789').valid, false);
  assert.equal(validatePasswordStrength('Taskora2026').valid, true);
});
