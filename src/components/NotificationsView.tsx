import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { formatRelativeTime } from '../lib/format';
import type { NotificationItem } from '../types';
import { EmptyState } from './EmptyState';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notification: NotificationItem) => void;
}

const TYPE_LABELS: Record<NotificationItem['type'], string> = {
  assignment: 'Assignment',
  task_update: 'Task update',
  comment: 'Comment',
  deadline: 'Deadline',
  project_invite: 'Project invite',
};

export function NotificationsView({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Updates on assignments, status changes, comments, and upcoming deadlines.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark all as read ({unreadCount})</span>
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Filter notifications"
        className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          onClick={() => setFilter('all')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
            filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'unread'}
          onClick={() => setFilter('unread')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
            filter === 'unread' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={filter === 'unread' ? 'All caught up' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'You have no unread notifications right now.'
              : 'When tasks are assigned or commented on, updates will appear here.'
          }
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {visible.map((item) => (
              <li
                key={item.id}
                className={`flex items-start justify-between gap-4 px-5 py-4 transition-colors sm:px-6 ${
                  !item.read ? 'bg-blue-50/35' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!item.read) onMarkRead(item.id);
                    onSelectNotification(item);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className={!item.read ? 'font-semibold text-[#1D4ED8]' : 'font-medium text-slate-600'}>
                      {TYPE_LABELS[item.type]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatRelativeTime(item.createdAt)}</span>
                    {!item.read && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#1D4ED8]">Unread</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{item.message}</p>
                </button>
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
