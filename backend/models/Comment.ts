import mongoose, { Schema, type Document } from 'mongoose';

export interface ICommentDoc extends Document {
  taskId: string;
  projectId: string;
  authorId: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<ICommentDoc>(
  {
    taskId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    authorId: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

export const CommentModel =
  mongoose.models.Comment ?? mongoose.model<ICommentDoc>('Comment', commentSchema);
