import mongoose, { Schema, type Document } from 'mongoose';

export interface ISessionDoc extends Document {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

const sessionSchema = new Schema<ISessionDoc>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

export const SessionModel =
  mongoose.models.Session ?? mongoose.model<ISessionDoc>('Session', sessionSchema);
