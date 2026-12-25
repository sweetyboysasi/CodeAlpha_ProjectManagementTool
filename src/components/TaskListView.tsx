import {
  formatDueLabel,
  isOverdue,
  PRIORITY_LABEL_MAP,
  PRIORITY_TEXT_CLASS,
  STATUS_OPTIONS,
} from '../lib/format';
import type { Task, TaskStatus, User } from '../types';
import { Avatar } from './Avatar';

interface TaskListViewProps {
  tasks: Task[];
  users: User[];
  onOpenTask: (taskId: string) => void;
  onMoveTask: (taskId: string, nextStatus: TaskStatus) => void;
}

export function TaskListView({ tasks, users, onOpenTask, onMoveTask }: TaskListViewProps) {
  const findUser = (id: string | null) => users.find((u) => u.id === id);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <th className="px-4 py-3">Key</th>
              <th className="px-4 py-3">Task</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assignee</th>
              <th className="px-4 py-3 text-right">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tasks.map((task) => {
              const assignee = findUser(task.assigneeId);
              const overdue = isOverdue(task);
              return (
                <tr key={task.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-500 whitespace-nowrap">
                    {task.code}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onOpenTask(task.id)}
                      className="max-w-md truncate text-left font-medium text-slate-900 hover:text-[#1D4ED8]"
                    >
                      {task.title}
                    </button>
                  </td>
                  <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${PRIORITY_TEXT_CLASS[task.priority]}`}>
                    {PRIORITY_LABEL_MAP[task.priority]}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      aria-label={`Status for ${task.code}`}
                      value={task.status}
                      onChange={(e) => onMoveTask(task.id, e.target.value as TaskStatus)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {assignee ? (
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={assignee.name}
                          avatarUrl={assignee.avatarUrl}
                          color={assignee.avatarColor}
                          size="xs"
                        />
                        <span className="text-xs text-slate-700">{assignee.name}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Unassigned</span>
                    )}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                      overdue ? 'font-semibold text-[#B91C1C]' : 'text-slate-600'
                    }`}
                  >
                    {formatDueLabel(task)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
