import mongoose, { Schema, type Document } from 'mongoose';

export type ActivityAction =
  | 'project_created'
  | 'project_updated'
  | 'project_deleted'
  | 'member_added'
  | 'member_removed'
  | 'task_created'
  | 'task_updated'
  | 'task_assigned'
  | 'task_moved'
  | 'task_deleted'
  | 'comment_added';

export interface IActivityDoc extends Document {
  projectId: string;
  taskId: string | null;
  actorId: string;
  action: ActivityAction;
  summary: string;
  meta: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

const activitySchema = new Schema<IActivityDoc>(
  {
    projectId: { type: String, required: true, index: true },
    taskId: { type: String, default: null, index: true },
    actorId: { type: String, required: true },
    action: {
      type: String,
      enum: [
        'project_created',
        'project_updated',
        'project_deleted',
        'member_added',
        'member_removed',
        'task_created',
        'task_updated',
        'task_assigned',
        'task_moved',
        'task_deleted',
        'comment_added',
      ],
      required: true,
    },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const ActivityModel =
  mongoose.models.Activity ?? mongoose.model<IActivityDoc>('Activity', activitySchema);
