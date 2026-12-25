import mongoose, { Schema, type Document } from 'mongoose';

export type ProjectStatus = 'active' | 'on_hold' | 'completed';
export type ProjectMemberRole = 'owner' | 'lead' | 'member';

export interface IProjectMember {
  userId: string;
  role: ProjectMemberRole;
  joinedAt: Date;
}

export interface IProjectDoc extends Document {
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  startDate: string;
  deadline: string;
  accentColor: string;
  ownerId: string;
  members: IProjectMember[];
  createdAt: Date;
  updatedAt: Date;
}

const projectMemberSchema = new Schema<IProjectMember>(
  {
    userId: { type: String, required: true },
    role: { type: String, enum: ['owner', 'lead', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new Schema<IProjectDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    key: { type: String, required: true, trim: true, uppercase: true, maxlength: 8 },
    description: { type: String, trim: true, default: '', maxlength: 1000 },
    status: {
      type: String,
      enum: ['active', 'on_hold', 'completed'],
      default: 'active',
    },
    startDate: { type: String, required: true },
    deadline: { type: String, required: true },
    accentColor: { type: String, default: '#1D4ED8' },
    ownerId: { type: String, required: true, index: true },
    members: { type: [projectMemberSchema], default: [] },
  },
  { timestamps: true }
);

export const ProjectModel =
  mongoose.models.Project ?? mongoose.model<IProjectDoc>('Project', projectSchema);
