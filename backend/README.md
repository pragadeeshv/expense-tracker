# Expense Tracker API

A production-ready **Expense Management and Approval Platform** built with Node.js, TypeScript, Express, PostgreSQL, and Prisma ORM. It supports multi-step expense workflows, role-based access control, real-time server-sent events, and a comprehensive REST API.

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 20+ |
| PostgreSQL | 16 |
| Docker & Docker Compose | optional (for containerised deployment) |

---

## Quick Start (Local)

```bash
# 1. Clone the repository
git clone <repository-url>
cd expense-tracker/backend

# 2. Set up environment variables
cp .env.example .env
# Edit .env and set DATABASE_URL, JWT_SECRET, etc.

# 3. Install dependencies
npm install

# 4. Run database migrations
npx prisma migrate dev

# 5. Seed the database with sample data
npx prisma db seed

# 6. Start the development server (with hot-reload)
npm run dev
```

The API will be available at `http://localhost:3000`.

| Resource | URL |
|----------|-----|
| REST API base | `http://localhost:3000/api` |
| **Interactive API Docs (Swagger UI)** | **`http://localhost:3000/api/docs`** |
| OpenAPI JSON spec | `http://localhost:3000/api/docs.json` |
| Health check | `http://localhost:3000/api/health` |

---

## Docker Quick Start

The full stack (database, API and frontend) is started from the repository root.
See the [root README](../README.md#quick-start-docker):

```bash
cd ..
cp .env.example .env      # set JWT_SECRET
docker compose up --build
```

The API container applies migrations and seeds the database on start.

---

## Available npm Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot-reload (tsx watch) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Start compiled production server |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint and auto-fix issues |
| `npm run format` | Format source files with Prettier |
| `npm run format:check` | Check formatting without modifying files |
| `npm test` | Run all Jest integration tests |
| `npm run test:coverage` | Run tests and generate coverage report |
| `npm run test:watch` | Run tests in watch mode |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:seed` | Seed the database |
| `npm run db:reset` | Reset and re-migrate the database |
| `npm run db:studio` | Open Prisma Studio |

---

## API Endpoints

All endpoints are prefixed with `/api`. Protected endpoints require a `Bearer` token in the `Authorization` header.

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/auth/login` | None | Log in and receive a JWT token |
| `GET` | `/api/auth/me` | Required | Get the currently authenticated user |

### Users (Admin only)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/users` | Admin | List all users |
| `GET` | `/api/users/:id` | Admin | Get a user by ID |
| `PATCH` | `/api/users/:id` | Admin | Update a user |

### Expenses

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/expenses` | Required | Create a new expense |
| `GET` | `/api/expenses` | Required | List expenses (paginated, filterable) |
| `GET` | `/api/expenses/:id` | Required | Get an expense by ID |
| `PATCH` | `/api/expenses/:id` | Required | Update a DRAFT expense |
| `DELETE` | `/api/expenses/:id` | Required | Delete a DRAFT expense |

### Expense Workflow

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/expenses/:id/submit` | Required | Submit a DRAFT expense for review |
| `POST` | `/api/expenses/:id/approve` | Admin | Approve a pending expense |
| `POST` | `/api/expenses/:id/reject` | Admin | Reject a pending expense |

### Expense History

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/expenses/:id/history` | Required | Get the status-change history of an expense |

### Dashboard

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/dashboard/stats` | Required | Get summary statistics for the dashboard |

### Real-time Events

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/events/stream` | Required | Subscribe to live expense events via SSE |

### Health

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/health` | None | Health check (includes DB connectivity) |

---

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | HTTP port the server listens on | `3000` |
| `NODE_ENV` | Runtime environment | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/expense_tracker?schema=public` |
| `JWT_SECRET` | Secret key for signing JWT tokens | `super_secret_key` |
| `JWT_EXPIRES_IN` | JWT token expiry duration | `24h` |
| `AUTO_APPROVE_THRESHOLD` | Expenses below this amount (₹) are approved automatically | `5000` |
| `LOGIN_RATE_LIMIT_MAX` | Failed logins allowed per client IP per window | `10` |
| `LOGIN_RATE_LIMIT_WINDOW_MINUTES` | Login rate-limit window | `15` |
| `TRUST_PROXY` | Express `trust proxy`: `false`, `true` or hop count (`1` behind nginx) | `false` |
| `BCRYPT_SALT_ROUNDS` | bcrypt hashing cost factor | `10` |
| `CORS_ORIGIN` | Allowed CORS origins (comma-separated) | `http://localhost:5173` |
| `LOG_LEVEL` | Pino log level | `info` |

---

## Architecture

The application follows a clean **layered architecture**:

```
src/
├── config/        — Environment validation (Zod) and configuration
├── controllers/   — Request handlers; parse input, call services, send response
├── services/      — Business logic and workflow state-machine
├── middleware/    — Auth (JWT), request-id, error-handler, role guard
├── routes/        — Express router definitions
├── errors/        — Typed application error classes
├── utils/         — Prisma singleton, Pino logger, response helpers
└── __tests__/     — Integration tests (Jest + Supertest)
```

**Data flow:** `Request → Middleware → Controller → Service → Prisma ORM → PostgreSQL`

**Key design decisions:**
- **Prisma ORM** manages all database access; raw queries are avoided.
- **Zod** validates all incoming request bodies and environment variables at startup.
- **JWT** (HS256) is used for stateless authentication; tokens carry `userId` and `role`.
- **Role-based access** is enforced via Express middleware (`requireAdmin`).
- **SSE** (`/api/events/stream`) pushes real-time expense status updates to connected clients.
- **Expense workflow** transitions are enforced server-side: `DRAFT → SUBMITTED → PROCESSING → APPROVAL_REQUIRED → APPROVED/REJECTED → COMPLETED`.
