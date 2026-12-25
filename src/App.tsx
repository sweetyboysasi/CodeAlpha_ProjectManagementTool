import { useCallback, useEffect, useState } from 'react';
import { ActivityView } from './components/ActivityView';
import { AuthView } from './components/AuthView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CreateTaskModal } from './components/CreateTaskModal';
import { DashboardView } from './components/DashboardView';
import { NotificationsView } from './components/NotificationsView';
import { ProjectModal } from './components/ProjectModal';
import { ProjectsView } from './components/ProjectsView';
import { ProjectWorkspaceView } from './components/ProjectWorkspaceView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TaskModal } from './components/TaskModal';
import { TeamView } from './components/TeamView';
import { ToastContainer } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import { api } from './lib/api';
import { connectSocket, disconnectSocket } from './lib/socket';
import type {
  ActivityItem,
  DashboardPayload,
  NavSection,
  NotificationItem,
  Project,
  ProjectStatus,
  Task,
  TaskPriority,
  TaskStatus,
  ToastMessage,
  User,
} from './types';

function makeToastId(): string {
  return `tst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Navigation
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Server state
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Modals
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [deletingProjectBusy, setDeletingProjectBusy] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createTaskDefaultStatus, setCreateTaskDefaultStatus] = useState<TaskStatus>('todo');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, description?: string) => {
      const id = makeToastId();
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setDashboard(dash);
    } catch {
      // handled gracefully on next refresh
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingWorkspace(true);
    try {
      const [dashRes, projRes, taskRes, userRes, actRes, notifRes] = await Promise.all([
        api.getDashboard(),
        api.listProjects(),
        api.listTasks(),
        api.listUsers(),
        api.listActivities({ limit: 80 }),
        api.listNotifications(),
      ]);
      setDashboard(dashRes);
      setProjects(projRes.projects);
      setTasks(taskRes.tasks);
      setUsers(userRes.users);
      setActivities(actRes.activities);
      setNotifications(notifRes.notifications);
    } catch (err) {
      pushToast(
        'error',
        'Failed to load workspace',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, [pushToast]);

  // Initial session check (quiet 200 endpoint avoids 401 console error on first visit)
  useEffect(() => {
    let active = true;
    api
      .getSession()
      .then((res) => {
        if (active) setCurrentUser(res.user);
      })
      .catch(() => {
        if (active) setCurrentUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load workspace & connect Socket.IO after authentication
  useEffect(() => {
    if (!currentUser) {
      disconnectSocket();
      return;
    }

    loadWorkspaceData();
    const socket = connectSocket();

    const handleTaskCreated = (task: Task) => {
      setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [...prev, task]));
      refreshDashboard();
    };
    const handleTaskUpdated = (task: Task) => {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      refreshDashboard();
    };
    const handleTaskDeleted = (payload: { taskId: string }) => {
      setTasks((prev) => prev.filter((t) => t.id !== payload.taskId));
      refreshDashboard();
    };
    const handleProjectCreated = (project: Project) => {
      setProjects((prev) => (prev.some((p) => p.id === project.id) ? prev : [project, ...prev]));
      socket.emit('project:join', project.id);
      refreshDashboard();
    };
    const handleProjectUpdated = (project: Project) => {
      setProjects((prev) => prev.map((p) => (p.id === project.id ? project : p)));
      refreshDashboard();
    };
    const handleProjectDeleted = (payload: { projectId: string }) => {
      setProjects((prev) => prev.filter((p) => p.id !== payload.projectId));
      setTasks((prev) => prev.filter((t) => t.projectId !== payload.projectId));
      setActiveProjectId((curr) => (curr === payload.projectId ? null : curr));
      refreshDashboard();
    };
    const handleActivityCreated = (activity: ActivityItem) => {
      setActivities((prev) => (prev.some((a) => a.id === activity.id) ? prev : [activity, ...prev]));
    };
    const handleNotificationCreated = (notification: NotificationItem) => {
      setNotifications((prev) =>
        prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev]
      );
      pushToast('info', notification.title, notification.message);
    };
    const handlePresenceUpdated = (payload: { onlineUserIds: string[] }) => {
      const onlineSet = new Set(payload.onlineUserIds);
      setUsers((prev) => prev.map((u) => ({ ...u, online: onlineSet.has(u.id) })));
    };

    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:deleted', handleTaskDeleted);
    socket.on('project:created', handleProjectCreated);
    socket.on('project:updated', handleProjectUpdated);
    socket.on('project:deleted', handleProjectDeleted);
    socket.on('activity:created', handleActivityCreated);
    socket.on('notification:created', handleNotificationCreated);
    socket.on('presence:updated', handlePresenceUpdated);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:deleted', handleTaskDeleted);
      socket.off('project:created', handleProjectCreated);
      socket.off('project:updated', handleProjectUpdated);
      socket.off('project:deleted', handleProjectDeleted);
      socket.off('activity:created', handleActivityCreated);
      socket.off('notification:created', handleNotificationCreated);
      socket.off('presence:updated', handlePresenceUpdated);
      disconnectSocket();
    };
  }, [currentUser?.id, loadWorkspaceData, pushToast, refreshDashboard]);

  // Keep project progress synchronized when local tasks change
  useEffect(() => {
    setProjects((prev) =>
      prev.map((p) => {
        const pTasks = tasks.filter((t) => t.projectId === p.id);
        const completed = pTasks.filter((t) => t.status === 'completed').length;
        const total = pTasks.length;
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        if (
          p.progress.total === total &&
          p.progress.completed === completed &&
          p.progress.percent === percent
        ) {
          return p;
        }
        return { ...p, progress: { total, completed, percent } };
      })
    );
  }, [tasks]);

  const handleLogout = async () => {
    await api.logout();
    disconnectSocket();
    setCurrentUser(null);
    setProjects([]);
    setTasks([]);
    setActivities([]);
    setNotifications([]);
    setDashboard(null);
    setActiveProjectId(null);
    setActiveSection('dashboard');
    pushToast('info', 'Signed out');
  };

  const handleOpenProject = (projectId: string) => {
    setActiveProjectId(projectId);
    setActiveSection('workspace');
  };

  const handleSaveProject = async (input: {
    name: string;
    description: string;
    startDate: string;
    deadline: string;
    status: ProjectStatus;
    accentColor: string;
    memberIds?: string[];
  }) => {
    if (editingProject) {
      const res = await api.updateProject(editingProject.id, input);
      setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
      refreshDashboard();
      pushToast('success', 'Project updated', res.project.name);
    } else {
      const res = await api.createProject(input);
      setProjects((prev) => (prev.some((p) => p.id === res.project.id) ? prev : [res.project, ...prev]));
      refreshDashboard();
      setActiveProjectId(res.project.id);
      setActiveSection('workspace');
      pushToast('success', 'Project created', res.project.name);
    }
    setEditingProject(null);
  };

  const handleConfirmDeleteProject = async () => {
    if (!deletingProject) return;
    setDeletingProjectBusy(true);
    try {
      await api.deleteProject(deletingProject.id);
      const removedId = deletingProject.id;
      setProjects((prev) => prev.filter((p) => p.id !== removedId));
      setTasks((prev) => prev.filter((t) => t.projectId !== removedId));
      if (activeProjectId === removedId) {
        setActiveProjectId(null);
        setActiveSection('projects');
      }
      setDeletingProject(null);
      refreshDashboard();
      pushToast('success', 'Project deleted');
    } catch (err) {
      pushToast('error', 'Could not delete project', err instanceof Error ? err.message : undefined);
    } finally {
      setDeletingProjectBusy(false);
    }
  };

  const handleCreateTask = async (input: {
    projectId: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId: string | null;
    dueDate: string;
    tags: string[];
  }) => {
    const res = await api.createTask(input);
    setTasks((prev) => (prev.some((t) => t.id === res.task.id) ? prev : [...prev, res.task]));
    refreshDashboard();
    pushToast('success', `Created ${res.task.code}`, res.task.title);
  };

  const handleMoveTask = async (taskId: string, nextStatus: TaskStatus) => {
    const previous = tasks.find((t) => t.id === taskId);
    if (!previous || previous.status === nextStatus) return;

    // Optimistic update with rollback on error
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
    try {
      const res = await api.updateTask(taskId, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
      refreshDashboard();
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? previous : t)));
      pushToast('error', 'Could not move task', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAddMemberToProject = async (
    projectId: string,
    userId: string,
    role: 'lead' | 'member'
  ) => {
    try {
      const res = await api.addProjectMember(projectId, { userId, role });
      setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
      refreshDashboard();
      pushToast('success', 'Team member added');
    } catch (err) {
      pushToast('error', 'Could not add member', err instanceof Error ? err.message : undefined);
    }
  };

  const handleRemoveMemberFromProject = async (projectId: string, userId: string) => {
    try {
      const res = await api.removeProjectMember(projectId, userId);
      setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
      refreshDashboard();
      pushToast('info', 'Member removed from project');
    } catch (err) {
      pushToast('error', 'Could not remove member', err instanceof Error ? err.message : undefined);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await api.markNotificationRead(id);
    } catch {
      // silent rollback not critical
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.markAllNotificationsRead();
      pushToast('success', 'All notifications marked as read');
    } catch {
      // ignore
    }
  };

  const handleSelectNotification = (notification: NotificationItem) => {
    if (notification.taskId) {
      setActiveTaskId(notification.taskId);
    } else if (notification.projectId) {
      handleOpenProject(notification.projectId);
    }
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <p className="font-display text-lg font-bold tracking-tight text-slate-900">TASKORA</p>
          <p className="mt-1 text-xs text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthView onAuthenticated={(user) => setCurrentUser(user)} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;
  const activeProjectTasks = activeProject
    ? tasks.filter((t) => t.projectId === activeProject.id)
    : [];
  const activeProjectActivities = activeProject
    ? activities.filter((a) => a.projectId === activeProject.id)
    : [];

  const handlePrimaryHeaderAction = () => {
    if (activeSection === 'workspace' && activeProject) {
      setCreateTaskDefaultStatus('todo');
      setCreateTaskOpen(true);
      return;
    }
    if (projects.length > 0 && activeSection === 'dashboard') {
      setCreateTaskDefaultStatus('todo');
      setCreateTaskOpen(true);
      return;
    }
    setEditingProject(null);
    setProjectModalOpen(true);
  };

  const primaryActionLabel =
    (activeSection === 'workspace' && activeProject) ||
    (activeSection === 'dashboard' && projects.length > 0)
      ? 'New Task'
      : 'New Project';

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC]">
      <Sidebar
        activeSection={activeSection}
        activeProjectId={activeProjectId}
        projects={projects}
        currentUser={currentUser}
        unreadNotifications={unreadCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={(section) => {
          setActiveSection(section);
          if (section !== 'workspace') setActiveProjectId(null);
        }}
        onOpenProject={handleOpenProject}
        onCreateProject={() => {
          setEditingProject(null);
          setProjectModalOpen(true);
        }}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          activeSection={activeSection}
          activeProjectName={activeProject?.name}
          searchQuery={globalSearch}
          notifications={notifications}
          unreadCount={unreadCount}
          onSearchChange={setGlobalSearch}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onPrimaryAction={
            activeSection === 'projects' || activeSection === 'workspace'
              ? undefined
              : handlePrimaryHeaderAction
          }
          primaryActionLabel={
            activeSection === 'projects' || activeSection === 'workspace'
              ? undefined
              : primaryActionLabel
          }
          onOpenNotifications={() => setActiveSection('notifications')}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllRead}
          onSelectNotification={handleSelectNotification}
        />

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1360px]">
            {activeSection === 'dashboard' && (
              <DashboardView
                data={dashboard}
                loading={loadingWorkspace}
                users={users}
                currentUser={currentUser}
                onCreateProject={() => {
                  setEditingProject(null);
                  setProjectModalOpen(true);
                }}
                onOpenProject={handleOpenProject}
                onOpenTask={setActiveTaskId}
                onViewAllProjects={() => setActiveSection('projects')}
                onViewAllActivity={() => setActiveSection('activity')}
              />
            )}

            {activeSection === 'projects' && (
              <ProjectsView
                projects={projects}
                users={users}
                currentUserId={currentUser.id}
                globalSearch={globalSearch}
                onCreateProject={() => {
                  setEditingProject(null);
                  setProjectModalOpen(true);
                }}
                onOpenProject={handleOpenProject}
                onEditProject={(project) => {
                  setEditingProject(project);
                  setProjectModalOpen(true);
                }}
                onDeleteProject={setDeletingProject}
              />
            )}

            {activeSection === 'workspace' && activeProject && (
              <ProjectWorkspaceView
                project={activeProject}
                tasks={activeProjectTasks}
                activities={activeProjectActivities}
                users={users}
                currentUserId={currentUser.id}
                globalSearch={globalSearch}
                onBack={() => {
                  setActiveSection('projects');
                  setActiveProjectId(null);
                }}
                onEditProject={() => {
                  setEditingProject(activeProject);
                  setProjectModalOpen(true);
                }}
                onDeleteProject={() => setDeletingProject(activeProject)}
                onAddTask={(status = 'todo') => {
                  setCreateTaskDefaultStatus(status);
                  setCreateTaskOpen(true);
                }}
                onMoveTask={handleMoveTask}
                onOpenTask={setActiveTaskId}
                onAddMember={({ userId, role }) =>
                  handleAddMemberToProject(activeProject.id, userId, role)
                }
                onRemoveMember={(userId) =>
                  handleRemoveMemberFromProject(activeProject.id, userId)
                }
              />
            )}

            {activeSection === 'workspace' && !activeProject && (
              <ProjectsView
                projects={projects}
                users={users}
                currentUserId={currentUser.id}
                globalSearch={globalSearch}
                onCreateProject={() => {
                  setEditingProject(null);
                  setProjectModalOpen(true);
                }}
                onOpenProject={handleOpenProject}
                onEditProject={(project) => {
                  setEditingProject(project);
                  setProjectModalOpen(true);
                }}
                onDeleteProject={setDeletingProject}
              />
            )}

            {activeSection === 'team' && (
              <TeamView
                users={users}
                projects={projects}
                tasks={tasks}
                currentUserId={currentUser.id}
                onAddUserToProject={handleAddMemberToProject}
              />
            )}

            {activeSection === 'activity' && (
              <ActivityView
                activities={activities}
                projects={projects}
                users={users}
                onOpenTask={setActiveTaskId}
              />
            )}

            {activeSection === 'notifications' && (
              <NotificationsView
                notifications={notifications}
                onMarkRead={handleMarkNotificationRead}
                onMarkAllRead={handleMarkAllRead}
                onSelectNotification={handleSelectNotification}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsView
                currentUser={currentUser}
                onUserUpdated={(updated) => {
                  setCurrentUser(updated);
                  setUsers((prev) =>
                    prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u))
                  );
                }}
                onToast={pushToast}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <ProjectModal
        open={projectModalOpen}
        project={editingProject}
        users={users}
        currentUserId={currentUser.id}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProject}
      />

      <CreateTaskModal
        open={createTaskOpen}
        projects={projects}
        users={users}
        defaultProjectId={activeProjectId ?? undefined}
        defaultStatus={createTaskDefaultStatus}
        onClose={() => setCreateTaskOpen(false)}
        onCreate={handleCreateTask}
      />

      <TaskModal
        taskId={activeTaskId}
        projects={projects}
        users={users}
        currentUser={currentUser}
        onClose={() => setActiveTaskId(null)}
        onTaskUpdated={(updated) => {
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          refreshDashboard();
        }}
        onTaskDeleted={(deletedId) => {
          setTasks((prev) => prev.filter((t) => t.id !== deletedId));
          refreshDashboard();
        }}
        onToast={pushToast}
      />

      <ConfirmDialog
        open={Boolean(deletingProject)}
        title={`Delete "${deletingProject?.name ?? ''}"?`}
        description="This permanently deletes the project along with all of its tasks, comments, and activity history."
        confirmLabel="Delete Project"
        busy={deletingProjectBusy}
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => setDeletingProject(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
