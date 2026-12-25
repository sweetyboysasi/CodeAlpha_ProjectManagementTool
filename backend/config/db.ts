import mongoose from 'mongoose';
import { env } from './env';

let mongoConnected = false;

export async function connectDatabase(): Promise<'mongodb' | 'embedded'> {
  if (!env.mongodbUri) {
    mongoConnected = false;
    return 'embedded';
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    console.log('[TASKORA] Connected to MongoDB via Mongoose.');
    return 'mongodb';
  } catch (err) {
    mongoConnected = false;
    console.warn(
      '[TASKORA] MongoDB connection unavailable, falling back to persistent embedded store:',
      err instanceof Error ? err.message : 'Connection error'
    );
    return 'embedded';
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  mongoConnected = false;
}
