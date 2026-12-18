# ▦ TaskFlow

A collaborative **Kanban project manager** built with the **MERN stack** (MongoDB, Express, React, Node.js).
Create boards, organize tasks into columns, drag and drop cards, assign teammates, and track priorities and due dates.

![CI](https://github.com/ma23apq/taskflow/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

![Board view](docs/screenshot-board.png)

## Features

- 🔐 **JWT authentication**: register, log in, bcrypt-hashed passwords, rate-limited auth endpoints
- 📋 **Boards**: create, rename and delete boards; see task counts on the dashboard
- 🧱 **Custom columns**: add, rename (double-click) and remove columns
- 🖱️ **Drag & drop**: move tasks between and within columns, with optimistic UI updates
- ✅ **Rich tasks**: description, priority, due date (overdue highlighting), labels and assignee
- 👥 **Collaboration**: invite members by email; access control on every endpoint
- 🔎 **Search & filters**: by text, priority, or "my tasks"
- 🌗 **Dark mode** via `prefers-color-scheme`, responsive layout
- 🧪 **Integration tests** for the API (Node test runner + Supertest)
- 🐳 **Docker Compose** one-command setup and **GitHub Actions** CI

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | React 19, React Router, Vite, plain CSS |
| Backend  | Node.js, Express 5, Mongoose, Zod validation, JWT, Helmet |
| Database | MongoDB |
| Testing  | `node:test`, Supertest, mongodb-memory-server |
| DevOps   | Docker, Docker Compose, Nginx, GitHub Actions |

## Architecture

```
taskflow/
├── server/                 # Express REST API
│   ├── src/
│   │   ├── config/         # env + database connection
│   │   ├── models/         # Mongoose schemas: User, Board, Task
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
│       └── api.js          # fetch wrapper for the REST API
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
cd server
npm test                                            # uses an in-memory MongoDB
MONGO_TEST_URI=mongodb://localhost:27017 npm test   # or a real MongoDB
```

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
| DELETE | `/api/boards/:id/tasks/:taskId` | Delete a task |

Errors use one shape: `{ "error": { "message": "...", "details": [{ "field", "message" }] } }`.

## Deployment

- **Database:** MongoDB Atlas (free tier)
- **API:** Render / Railway / Fly.io: set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV=production`
- **Client:** Vercel / Netlify: set `VITE_API_URL` to the API origin

## Roadmap

- [ ] Real-time updates with Socket.IO
- [ ] Task comments and activity log
- [ ] File attachments
- [ ] Email notifications for due dates
- [ ] Refresh tokens with httpOnly cookies
- [ ] Frontend tests (Vitest + React Testing Library)

Contributions welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
