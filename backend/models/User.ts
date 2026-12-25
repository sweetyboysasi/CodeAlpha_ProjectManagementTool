import mongoose, { Schema, type Document } from 'mongoose';

export type UserRole = 'admin' | 'member';

export interface IUserDoc extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  title: string;
  department: string;
  bio: string;
  avatarUrl: string;
  avatarColor: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    title: { type: String, trim: true, default: 'Team Member', maxlength: 100 },
    department: { type: String, trim: true, default: 'Engineering', maxlength: 80 },
    bio: { type: String, trim: true, default: '', maxlength: 400 },
    avatarUrl: { type: String, trim: true, default: '' },
    avatarColor: { type: String, trim: true, default: '#1D4ED8' },
  },
  { timestamps: true }
);

export const UserModel =
  mongoose.models.User ?? mongoose.model<IUserDoc>('User', userSchema);
