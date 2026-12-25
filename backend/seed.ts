import { connectDatabase, disconnectDatabase, isMongoConnected } from './config/db';
import { ActivityModel } from './models/Activity';
import { CommentModel } from './models/Comment';
import { NotificationModel } from './models/Notification';
import { ProjectModel } from './models/Project';
import { SessionModel } from './models/Session';
import { TaskModel } from './models/Task';
import { UserModel } from './models/User';
import { embeddedStore } from './store/documentStore';
import { seedMongoDatabase } from './store/repository';

async function runSeed(): Promise<void> {
  const mode = await connectDatabase();
  if (mode === 'mongodb' && isMongoConnected()) {
    await Promise.all([
      UserModel.deleteMany({}),
      ProjectModel.deleteMany({}),
      TaskModel.deleteMany({}),
      CommentModel.deleteMany({}),
      NotificationModel.deleteMany({}),
      ActivityModel.deleteMany({}),
      SessionModel.deleteMany({}),
    ]);
    await seedMongoDatabase();
    console.log('[TASKORA] MongoDB seeded successfully.');
    await disconnectDatabase();
    return;
  }

  embeddedStore.resetWithSeed();
  console.log('[TASKORA] Embedded store (.data/taskora-store.json) seeded successfully.');
}

runSeed().catch((err) => {
  console.error('[TASKORA] Seed failed:', err);
  process.exit(1);
});
