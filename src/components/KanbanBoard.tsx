import { useState, type DragEvent } from 'react';
import { GripVertical, Plus } from 'lucide-react';
import {
  formatCompactDue,
  isOverdue,
  PRIORITY_LABEL_MAP,
  PRIORITY_TEXT_CLASS,
  STATUS_OPTIONS,
} from '../lib/format';
import type { Task, TaskStatus, User } from '../types';
import { Avatar } from './Avatar';

interface KanbanBoardProps {
  tasks: Task[];
  users: User[];
  onMoveTask: (taskId: string, nextStatus: TaskStatus) => void;
  onOpenTask: (taskId: string) => void;
  onQuickAdd: (status: TaskStatus) => void;
}

const COLUMN_ACCENTS: Record<TaskStatus, string> = {
  todo: 'bg-slate-400',
  in_progress: 'bg-[#1D4ED8]',
  review: 'bg-[#D97706]',
  completed: 'bg-[#15803D]',
};

export function KanbanBoard({
  tasks,
  users,
  onMoveTask,
  onOpenTask,
  onQuickAdd,
}: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const findUser = (id: string | null) => users.find((u) => u.id === id);

  const handleDragStart = (e: DragEvent<HTMLElement>, taskId: string) => {
    setDraggingId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverCol(null);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== status) setDragOverCol(status);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, status: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingId;
    setDragOverCol(null);
    setDraggingId(null);
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== status) {
      onMoveTask(taskId, status);
    }
  };

  return (
    <div
      data-testid="kanban-board"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
    >
      {STATUS_OPTIONS.map((column) => {
        const columnTasks = tasks.filter((t) => t.status === column.value);
        const isHighlighted = dragOverCol === column.value;

        return (
          <div
            key={column.value}
            data-testid={`kanban-col-${column.value}`}
            onDragOver={(e) => handleDragOver(e, column.value)}
            onDragLeave={() => {
              if (dragOverCol === column.value) setDragOverCol(null);
            }}
            onDrop={(e) => handleDrop(e, column.value)}
            className={`flex min-h-[420px] flex-col rounded-xl border p-3 transition-colors ${
              isHighlighted
                ? 'border-[#1D4ED8] bg-blue-50/40'
                : 'border-slate-200 bg-slate-100/70'
            }`}
          >
            {/* Column header */}
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${COLUMN_ACCENTS[column.value]}`}
                />
                <h3 className="font-display text-sm font-semibold text-slate-800">
                  {column.label}
                </h3>
                <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                  {columnTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onQuickAdd(column.value)}
                aria-label={`Add task to ${column.label}`}
                className="rounded-md p-1 text-slate-500 transition-colors hover:bg-white hover:text-slate-900"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Cards */}
            <div className="flex flex-1 flex-col gap-2.5">
              {columnTasks.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 py-8 text-center">
                  <p className="text-xs text-slate-500">Drop a task here</p>
                </div>
              ) : (
                columnTasks.map((task) => {
                  const assignee = findUser(task.assigneeId);
                  const overdue = isOverdue(task);
                  const isDragging = draggingId === task.id;

                  return (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={handleDragEnd}
                      className={`group rounded-lg border border-slate-200 bg-white p-3.5 transition-all hover:border-slate-300 ${
                        isDragging ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs">
                          <GripVertical
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 cursor-grab text-slate-300 group-hover:text-slate-500"
                          />
                          <span className="font-mono font-medium text-slate-500">
                            {task.code}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className={`font-medium ${PRIORITY_TEXT_CLASS[task.priority]}`}>
                            {PRIORITY_LABEL_MAP[task.priority]}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenTask(task.id)}
                        className="mt-2 block w-full text-left text-sm font-medium leading-snug text-slate-900 hover:text-[#1D4ED8]"
                      >
                        {task.title}
                      </button>

                      {task.tags.length > 0 && (
                        <p className="mt-1.5 truncate text-xs text-slate-400">
                          {task.tags.join(' · ')}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {assignee ? (
                            <Avatar
                              name={assignee.name}
                              avatarUrl={assignee.avatarUrl}
                              color={assignee.avatarColor}
                              size="xs"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400">Unassigned</span>
                          )}
                          <span
                            className={`whitespace-nowrap font-mono text-[11px] tabular-nums ${
                              overdue ? 'font-medium text-[#B91C1C]' : 'text-slate-500'
                            }`}
                          >
                            {formatCompactDue(task)}
                          </span>
                        </div>

                        {/* Accessible move control for keyboard/touch users */}
                        <label className="sr-only" htmlFor={`move-${task.id}`}>
                          Move {task.code} to status
                        </label>
                        <select
                          id={`move-${task.id}`}
                          value={task.status}
                          onChange={(e) => onMoveTask(task.id, e.target.value as TaskStatus)}
                          aria-label={`Status for ${task.code}`}
                          className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 focus:border-[#1D4ED8] focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
