# ▦ TaskFlow

A collaborative **Kanban project manager** built with the **MERN stack** (MongoDB, Express, React, Node.js).
Create boards, organize tasks into columns, drag and drop cards, assign teammates, and track priorities and due dates.

![CI](https://github.com/ma23apq/taskflow/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

<!-- After deploying (docs/DEPLOYMENT.md), replace this line with your live URL: -->
**Live demo:** _coming soon_

![Board view](docs/screenshot-board.png)

<details><summary>More screenshots</summary>

![Task comments](docs/screenshot-comments.png)
![Live presence](docs/screenshot-realtime.png)

</details>

## Features

- 🔐 **JWT authentication**: register, log in, bcrypt-hashed passwords, rate-limited auth endpoints
- 📋 **Boards**: create, rename and delete boards; see task counts on the dashboard
- 🧱 **Custom columns**: add, rename (double-click) and remove columns
- ⚡ **Real-time collaboration** with Socket.IO: changes by teammates appear instantly, and avatars show who is viewing the board
- 🖱️ **Drag & drop**: move tasks between and within columns, with optimistic UI updates
- ✅ **Rich tasks**: description, priority, due date (overdue highlighting), labels and assignee
- 💬 **Task comments**: discuss tasks in a live-updating thread, with edit and delete permissions and comment counts on cards
- 👥 **Collaboration**: invite members by email; access control on every endpoint
- 🔎 **Search & filters**: by text, priority, or "my tasks"
- 🌗 **Dark mode** via `prefers-color-scheme`, responsive layout
- 🧪 **Tested end to end**: API and Socket.IO integration tests (Node test runner + Supertest), and frontend tests (Vitest + React Testing Library, ~87% line coverage)
- 🐳 **Docker Compose** one-command setup and **GitHub Actions** CI

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | React 19, React Router, Socket.IO client, Vite, plain CSS |
| Backend  | Node.js, Express 5, Socket.IO, Mongoose, Zod validation, JWT, Helmet |
| Database | MongoDB |
| Testing  | `node:test`, Supertest, mongodb-memory-server, Vitest, React Testing Library |
| DevOps   | Docker, Docker Compose, Nginx, GitHub Actions |

## Architecture

```
taskflow/
├── server/                 # Express REST API
│   ├── src/
│   │   ├── realtime.js     # Socket.IO: JWT handshake, board rooms, presence
│   │   ├── config/         # env + database connection
│   │   ├── models/         # Mongoose schemas: User, Board, Task, Comment
│   │   ├── controllers/    # route handlers (business logic)
│   │   ├── routes/         # Express routers
│   │   ├── middleware/     # auth, validation, error handling
│   │   └── utils/          # zod schemas, errors, seed script
│   └── tests/              # API integration tests
├── client/                 # React single-page app
│   └── src/
│       ├── pages/          # Auth, Dashboard, Board
│       ├── components/     # Column, TaskCard, TaskModal, Navbar
│       ├── context/        # AuthContext (JWT session)
│       ├── hooks/          # useBoardRealtime (applies live events)
│       ├── socket.js       # shared Socket.IO connection
│       ├── api.js          # fetch wrapper for the REST API
│       └── __tests__/      # Vitest + React Testing Library
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Quick start (Docker)

```bash
git clone https://github.com/ma23apq/taskflow.git
cd taskflow
docker compose up --build
```

Open http://localhost:8080 and create an account.

## Local development

**Prerequisites:** Node.js 18+ and MongoDB running locally (or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
# 1. API
cd server
cp .env.example .env        # set MONGO_URI and JWT_SECRET
npm install
npm run seed                # optional: demo@taskflow.dev / password123
npm run dev                 # http://localhost:5000

# 2. Client (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173 (proxies /api to :5000)
```

### Running tests

```bash
# API + Socket.IO integration tests
cd server
npm test                                            # uses an in-memory MongoDB
MONGO_TEST_URI=mongodb://localhost:27017 npm test   # or a real MongoDB

# Frontend tests
cd client
npm test              # run once
npm run test:watch    # re-run on save
npm run coverage      # with a coverage report in client/coverage/
```

The frontend tests use the user's point of view (roles, labels and visible text) rather than implementation details. They cover:

- **Components**: task cards, the task editor (form parsing and validation errors), and columns (renaming, and where a dragged card lands)
- **API client**: auth and socket headers, error handling, and logging out on a 401
- **Real-time hook**: every Socket.IO event, presence, and reloading after a reconnect, using a fake socket
- **Pages**: login and register flows, route guards, the dashboard, and the board page (filters, creating and editing tasks, optimistic drag-and-drop with rollback, members, live updates)

GitHub Actions runs both suites on every push and pull request.

## API reference

All endpoints except register/login require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST   | `/api/auth/register` | Create an account |
| POST   | `/api/auth/login` | Log in, returns a JWT |
| GET    | `/api/auth/me` | Current user |
| GET    | `/api/boards` | Boards you own or are a member of |
| POST   | `/api/boards` | Create a board |
| GET    | `/api/boards/:id` | Board with its tasks |
| PATCH  | `/api/boards/:id` | Update a board (owner) |
| DELETE | `/api/boards/:id` | Delete a board and its tasks (owner) |
| POST   | `/api/boards/:id/columns` | Add a column |
| PATCH  | `/api/boards/:id/columns/:columnId` | Rename a column |
| DELETE | `/api/boards/:id/columns/:columnId` | Delete an empty column |
| POST   | `/api/boards/:id/members` | Invite a member by email (owner) |
| DELETE | `/api/boards/:id/members/:userId` | Remove a member (owner) |
| GET    | `/api/boards/:id/tasks?q=&priority=&assignee=` | Search and filter tasks |
| POST   | `/api/boards/:id/tasks` | Create a task |
| PATCH  | `/api/boards/:id/tasks/:taskId` | Update a task |
| PATCH  | `/api/boards/:id/tasks/:taskId/move` | Move a task (`{ column, order }`) |
| DELETE | `/api/boards/:id/tasks/:taskId` | Delete a task and its comments |
| GET    | `/api/boards/:id/tasks/:taskId/comments` | List a task's comments (oldest first) |
| POST   | `/api/boards/:id/tasks/:taskId/comments` | Add a comment (`{ body }`, 1–1000 chars) |
| PATCH  | `/api/boards/:id/tasks/:taskId/comments/:commentId` | Edit your own comment |
| DELETE | `/api/boards/:id/tasks/:taskId/comments/:commentId` | Delete a comment (author or board owner) |

Errors use one shape: `{ "error": { "message": "...", "details": [{ "field", "message" }] } }`.

## Real-time updates

The API and a Socket.IO server share one HTTP server. How it works:

1. The client connects with its JWT in the handshake (`auth.token`), and the server rejects invalid tokens.
2. On opening a board, the client emits `board:join`. The server checks membership before adding the socket to the `board:<id>` room.
3. After every successful REST change, the server broadcasts an event to that room. The REST request carries an `X-Socket-Id` header, so the tab that made the change is skipped: it has already updated from the HTTP response.
4. After a reconnect, the client reloads the board so it doesn't miss changes made while it was offline.

| Event | Payload | Sent when |
|-------|---------|-----------|
| `task:created` / `task:updated` | `{ task }` | A task is created or edited |
| `task:moved` | `{ task, order: [{ _id, column, order }] }` | A task is dragged (includes the whole destination column order) |
| `task:deleted` | `{ taskId }` | A task is deleted |
| `comment:created` / `comment:updated` | `{ taskId, comment }` | A comment is added or edited |
| `comment:deleted` | `{ taskId, commentId }` | A comment is deleted |
| `column:created` / `column:updated` | `{ column }` | A column is added or renamed |
| `column:deleted` | `{ columnId }` | A column is removed |
| `board:updated` | `{ board }` | Title or members change |
| `board:deleted` | `{}` | The owner deletes the board |
| `board:removed` | `{}` | You were removed from the board (you also leave its room) |
| `presence` | `{ users }` | Someone opens or leaves the board |

## Deployment

TaskFlow runs on free tiers: **MongoDB Atlas** (database), **Render** (API and WebSockets) and **Vercel** (frontend).
👉 **[Step-by-step deployment guide](docs/DEPLOYMENT.md)**: about 30 minutes, with troubleshooting.

Production setup included in the repo:

- [`render.yaml`](render.yaml): a Render Blueprint that generates a JWT secret and adds a health check
- [`client/vercel.json`](client/vercel.json) / [`client/public/_redirects`](client/public/_redirects): page-refresh support for Vercel / Netlify
- The API refuses to start with missing or weak production settings, trusts the host's proxy for correct rate limiting, reports database health at `/api/health`, and shuts down cleanly on redeploys
- The frontend tells users when a sleeping free-tier server is waking up

## Roadmap

- [ ] Activity log
- [ ] @mentions in comments
- [ ] File attachments
- [ ] Email notifications for due dates
- [ ] Refresh tokens with httpOnly cookies

Contributions welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
