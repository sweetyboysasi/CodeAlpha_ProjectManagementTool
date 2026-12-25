# TASKORA — Smart Project Management Platform

**Plan. Collaborate. Achieve.**

TASKORA is a full-stack project management platform built for organizing projects, managing tasks across a four-stage Kanban board, collaborating through task comments, and tracking team activity with real-time updates via Socket.IO.

## Architecture & Folder Structure

```text
/
├── server.ts                       # HTTP + Express + Socket.IO + Vite/static entry point
├── package.json                    # Scripts and dependencies
├── .env.example                    # Environment variable template
├── backend/
│   ├── config/
│   │   ├── env.ts                  # Environment config loader
│   │   └── db.ts                   # MongoDB/Mongoose connector (+ embedded fallback)
│   ├── models/                     # Mongoose schemas & models
│   │   ├── User.ts
│   │   ├── Project.ts
│   │   ├── Task.ts
│   │   ├── Comment.ts
│   │   ├── Notification.ts
│   │   ├── Activity.ts
│   │   └── Session.ts
│   ├── store/
│   │   ├── documentStore.ts        # Atomic file-backed persistent store (.data/)
│   │   ├── repository.ts           # Unified Mongoose / embedded data repository
│   │   └── seedData.ts             # Sample projects, tasks, comments, and accounts
│   ├── middleware/
│   │   ├── auth.ts                 # Session auth (hashed tokens, cookie + Bearer)
│   │   ├── rateLimit.ts            # Sliding-window rate limiter
│   │   └── errorHandler.ts         # Centralized HTTP error handler
│   ├── controllers/                # Route business logic
│   ├── routes/                     # Modular REST API routers
│   ├── socket/index.ts             # Socket.IO room-based real-time server
│   ├── utils/
│   │   ├── metrics.ts              # Pure dashboard/RBAC/validation logic
│   │   └── metrics.test.ts         # node:test unit tests
│   ├── seed.ts                     # Standalone seed CLI script
│   └── types.ts                    # Backend DTO types
└── src/
    ├── index.css                   # Tailwind v4 design tokens & typography
    ├── types/index.ts              # Shared frontend TypeScript models
    ├── lib/
    │   ├── api.ts                  # Typed REST client
    │   ├── socket.ts               # Socket.IO client wrapper
    │   └── format.ts               # Date, status, and priority helpers
    └── components/                 # Modular SaaS UI screens & modals
```

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment (optional for local preview):**
   ```bash
   cp .env.example .env
   ```
   - Set `MONGODB_URI` to connect to local MongoDB or MongoDB Atlas via Mongoose.
   - If `MONGODB_URI` is left blank, TASKORA persists all records automatically to `.data/taskora-store.json` so every feature runs immediately without a separate database daemon.
3. **Seed sample data (optional; first launch auto-seeds if empty):**
   ```bash
   npm run seed
   ```
4. **Start the development server (port 3000):**
   ```bash
   npm run dev
   ```
5. **Run unit tests & production build:**
   ```bash
   npx --yes tsx --test backend/utils/metrics.test.ts
   npm run lint
   npm run build
   npm start
   ```

## Sample Accounts

All sample accounts share the password `Taskora2026!` (stored as bcrypt hashes):
- `aarav@taskora.app` — Engineering Lead (Admin)
- `maya@taskora.app` — Senior Product Designer
- `david@taskora.app` — Backend Engineer
- `elena@taskora.app` — QA & Release Manager

You can also register a brand-new account from the Sign In screen.

## REST API Overview

| Group | Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Users** | `GET /api/users`, `PATCH /api/users/profile`, `PATCH /api/users/password` |
| **Dashboard** | `GET /api/dashboard` |
| **Projects** | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PATCH /api/projects/:id`, `DELETE /api/projects/:id` |
| **Members** | `POST /api/projects/:id/members`, `DELETE /api/projects/:id/members/:userId` |
| **Tasks** | `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id` |
| **Comments** | `GET /api/tasks/:taskId/comments`, `POST /api/tasks/:taskId/comments`, `DELETE /api/tasks/comments/:commentId` |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` |
| **Activity** | `GET /api/activities` |

## Real-Time Events (Socket.IO)

- `task:created`, `task:updated`, `task:deleted`
- `project:created`, `project:updated`, `project:deleted`
- `comment:created`, `comment:deleted`
- `notification:created`, `activity:created`, `presence:updated`
