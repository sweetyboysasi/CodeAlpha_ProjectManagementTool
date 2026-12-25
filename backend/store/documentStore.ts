import fs from 'fs';
import path from 'path';
import type { DatabaseSnapshot } from '../types';
import { buildSeedData } from './seedData';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'taskora-store.json');

export class DocumentStore {
  private data: DatabaseSnapshot;
  private initialized = false;

  constructor() {
    this.data = {
      users: [],
      projects: [],
      tasks: [],
      comments: [],
      notifications: [],
      activities: [],
      sessions: [],
    };
  }

  public init(): void {
    if (this.initialized) return;
    fs.mkdirSync(DATA_DIR, { recursive: true });

    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSnapshot>;
        this.data = {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          projects: Array.isArray(parsed.projects) ? parsed.projects : [],
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
          comments: Array.isArray(parsed.comments) ? parsed.comments : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        };
      } catch {
        this.data = buildSeedData();
        this.persist();
      }
    } else {
      this.data = buildSeedData();
      this.persist();
    }

    // Seed if empty (first launch)
    if (this.data.users.length === 0) {
      this.data = buildSeedData();
      this.persist();
    }

    this.initialized = true;
  }

  public resetWithSeed(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    this.data = buildSeedData();
    this.persist();
    this.initialized = true;
  }

  public get snapshot(): DatabaseSnapshot {
    if (!this.initialized) this.init();
    return this.data;
  }

  public persist(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  }
}

export const embeddedStore = new DocumentStore();
