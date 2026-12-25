import mongoose, { Schema, type Document } from 'mongoose';

export type NotificationType =
  | 'assignment'
  | 'task_update'
  | 'comment'
  | 'deadline'
  | 'project_invite';

export interface INotificationDoc extends Document {
  userId: string;
  actorId: string | null;
  projectId: string | null;
  taskId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotificationDoc>(
  {
    userId: { type: String, required: true, index: true },
    actorId: { type: String, default: null },
    projectId: { type: String, default: null },
    taskId: { type: String, default: null },
    type: {
      type: String,
      enum: ['assignment', 'task_update', 'comment', 'deadline', 'project_invite'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const NotificationModel =
  mongoose.models.Notification ??
  mongoose.model<INotificationDoc>('Notification', notificationSchema);
