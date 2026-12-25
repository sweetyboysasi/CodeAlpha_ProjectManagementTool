import mongoose, { Schema, type Document } from 'mongoose';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export interface ITaskDoc extends Document {
  projectId: string;
  code: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  reporterId: string;
  dueDate: string;
  order: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITaskDoc>(
  {
    projectId: { type: String, required: true, index: true },
    code: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, default: '', maxlength: 3000 },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'review', 'completed'],
      default: 'todo',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    assigneeId: { type: String, default: null, index: true },
    reporterId: { type: String, required: true },
    dueDate: { type: String, required: true },
    order: { type: Number, default: 0 },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const TaskModel =
  mongoose.models.Task ?? mongoose.model<ITaskDoc>('Task', taskSchema);
