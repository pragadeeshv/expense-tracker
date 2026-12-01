# Expense Management & Approval Platform

Employees create expenses and submit them into a fixed approval workflow. Admins review, approve or reject them. Status changes reach every open browser in real time over Server-Sent Events (SSE).

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Redux Toolkit, React Router, MUI, React Hook Form + Zod, Recharts |
| Backend | Node.js 20, Express, TypeScript, Prisma, Zod, JWT, bcrypt, Pino |
| Database | PostgreSQL 16 |
| Real time | SSE (`GET /api/events/stream`) |
| Tests | Jest + React Testing Library (frontend), Jest + Supertest against a real database (backend) |
| Delivery | Docker Compose (Postgres + API + nginx-served frontend) |

## Architecture

```
React SPA ──HTTP/JSON──▶ Express API ──▶ Service layer ──▶ Prisma ──▶ PostgreSQL
   ▲                     (routes → validation →            (workflow state
   │                      auth/RBAC → controllers)          machine, rules)
   └──────────── SSE: expense_status_change ◀── event emitter ◀──┘
```

- **The backend owns the workflow.** Every status change is checked against a state machine and saved in one transaction with its history rows. The UI only shows the status the API returns.
- **Authorization is enforced server-side** by JWT authentication and role middleware, plus ownership checks in services. The frontend route guards are a convenience only.

## Repository layout

```
.
├── backend/              Express API
│   ├── src/              config, routes, controllers, services, middleware, schemas, utils
│   ├── prisma/           schema.prisma, migrations/, seed.ts
│   ├── tests/            integration tests (real PostgreSQL)
│   └── docs/             API spec, business rules, DB design (ER diagram), test plan
├── frontend/             React SPA
│   └── src/              app, features/*, components, hooks, services, stores, tests
├── docs/                 PRD and frontend design docs
├── docker-compose.yml    full stack
└── .env.example          compose settings
```

## Quick start (Docker)

```bash
cp .env.example .env              # then set JWT_SECRET (e.g. openssl rand -base64 48)
docker compose up --build
```

| | URL |
|---|---|
| App | http://localhost:8080 |
| API | http://localhost:3000/api |
| Swagger UI | http://localhost:3000/api/docs |

On start, the API container applies migrations and seeds the test users and sample expenses. The seed is safe to run every time: it only adds sample expenses to an empty database. nginx serves the frontend and passes `/api` (including the SSE stream) through to the API.

## Local development

Needs Node.js 20+ and PostgreSQL 16. To run only the database in Docker:

```bash
docker run -d --name expense_tracker_db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=expense_tracker postgres:16-alpine
```

**Backend**

```bash
cd backend
cp .env.example .env              # set DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate dev            # create tables
npx prisma db seed                # test users + sample expenses
npm run dev                       # http://localhost:3000
```

**Frontend** (in a second terminal)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                       # http://localhost:5173
```

## Test credentials

| Role | Email | Password |
|---|---|---|
| User | `john@example.com` | `password123` |
| User | `jane@example.com` | `password123` |
| Admin | `admin@example.com` | `admin123` |
| Admin | `finance.admin@example.com` | `admin123` |
| User (inactive, cannot log in) | `inactive@example.com` | `password123` |

These are seed-only demo accounts.

## Workflow and business rules

```
DRAFT → SUBMITTED → PROCESSING ─┬─ amount < ₹5,000 ──▶ APPROVED → COMPLETED
                                └─ amount ≥ ₹5,000 ──▶ APPROVAL_REQUIRED ─┬─ admin approves ─▶ APPROVED → COMPLETED
                                                                           └─ admin rejects ──▶ REJECTED (comment required)
```

- **Threshold:** under ₹5,000 is approved automatically; ₹5,000 or more (including exactly ₹5,000) waits for an admin. Set it with `AUTO_APPROVE_THRESHOLD`.
- **Editing and deleting:** only allowed while the expense is a `DRAFT`.
- **Rejection is final:** `REJECTED` cannot be resubmitted; the employee creates a new expense.
- **No self-approval:** admins cannot approve or reject their own expenses. The seed has two admins so each can approve the other's.
- **Ownership:** an expense always belongs to the logged-in user who creates it, so the form has no employee field.
- **History:** every transition is recorded with who did it, when, and any comment. Automatic steps are recorded against the system admin account.
- **`FAILED`:** this state exists in the model but nothing in this version produces it.

Full rules: [backend/docs/BUSINESS_RULES.md](backend/docs/BUSINESS_RULES.md).

## Security notes

**In place**
- **Passwords** are hashed with bcrypt and never returned by the API.
- **Login** uses JWTs (24h expiry). Every request re-checks that the user still exists and is active, so deactivating a user takes effect immediately.
- **Authorization** is enforced on the server: role middleware on admin routes, plus ownership and self-approval checks in the service layer. A normal user calling an admin endpoint gets 403.
- **Input** is validated with Zod on every request body, query string and route parameter. Errors use one consistent JSON shape.
- **Login rate limit:** 10 failed attempts per client IP per 15 minutes, then 429. Successful logins don't count, so real users are not locked out. Configurable with `LOGIN_RATE_LIMIT_*`.
- **Security headers** come from `helmet`: `nosniff`, frame denial, HSTS, a strict CSP, and no `X-Powered-By`. CSP is relaxed only on the Swagger UI page.
- **CORS** is limited to the configured frontend origin(s) (`CORS_ORIGIN`).
- **Secrets** stay out of git: `.env` files are ignored and `JWT_SECRET` is required at startup (32+ characters).
- **Logs** never contain the `Authorization` header, passwords, or the SSE token.

**Known trade-offs (what I'd change for production)**
- **Token storage.** The JWT is kept in `localStorage` for simplicity, which means a successful XSS attack could read it. For production I'd use an `httpOnly`, `SameSite` cookie with CSRF protection, plus short-lived access tokens with refresh tokens.
- **SSE authentication.** The browser's `EventSource` can't send headers, so the stream passes the JWT as `?token=`. It's removed from the API's logs, but it can still appear in proxy access logs. In production I'd exchange the JWT for a short-lived, single-use stream token, or use the cookie above.
- **Rate-limit storage.** The limiter keeps its counts in memory, which is fine for one instance. With several API instances I'd move it to a shared store such as Redis.
- **Proxy trust.** In Docker, `TRUST_PROXY=1` makes the API read the client IP from nginx. Port 3000 is also published for direct API and Swagger access, and a direct client could send a fake `X-Forwarded-For` header to get around the login limit. In production, only the proxy would be exposed.

## Running the tests

**Frontend** (no backend needed; API calls are mocked):

```bash
cd frontend
npm test                          # unit + component tests
npm run test:coverage             # with coverage thresholds (80% lines/statements/functions, 70% branches)
npm run lint
```

**Backend** (needs PostgreSQL). The integration tests **delete all expenses** before each test, so point them at a separate database, not your dev data:

```bash
cd backend
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/expense_tracker_test?schema=public"
npx prisma migrate deploy && npx prisma db seed
npm test
```

## Reviewer walkthrough

1. Sign in as `john@example.com` and create an expense under ₹5,000, then open it and click **Submit for Approval**. It goes straight to **Completed**.
2. Create one at or above ₹5,000 and submit it. It stops at **Approval Required**.
3. In another browser (or a private window), sign in as `admin@example.com` and open **Approval Queue**. Approve it, and John's window updates to **Completed** without a refresh.
4. Create and submit another large expense as John, then reject it as the admin with a comment.
5. Refresh. The status and the **Workflow History** (who did each step, when, and any comment) are loaded from the database.
6. Calling an admin endpoint with John's token returns 403:
   ```bash
   TOKEN=$(curl -s localhost:3000/api/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"john@example.com","password":"password123"}' | sed -E 's/.*"token":"([^"]+)".*/\1/')
   curl -i -X POST localhost:3000/api/expenses/1/approve -H "Authorization: Bearer $TOKEN"
   ```

## Documentation

| Document | Contents |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Product requirements |
| [backend/docs/API_SPECIFICATION.md](backend/docs/API_SPECIFICATION.md) | Every endpoint, request/response shape and error code (Swagger UI also at `/api/docs`) |
| [backend/docs/BUSINESS_RULES.md](backend/docs/BUSINESS_RULES.md) | Workflow, thresholds, permissions |
| [backend/docs/DATABASE_DESIGN.md](backend/docs/DATABASE_DESIGN.md) | Tables, indexes, ER diagram, migrations, seed |
| [backend/docs/TECHNICAL_DESIGN.md](backend/docs/TECHNICAL_DESIGN.md) | Backend architecture |
| [docs/FRONTEND_TECHNICAL_DESIGN.md](docs/FRONTEND_TECHNICAL_DESIGN.md) | Frontend architecture |
| [backend/docs/TEST_PLAN.md](backend/docs/TEST_PLAN.md), [docs/FRONTEND_TEST_PLAN.md](docs/FRONTEND_TEST_PLAN.md) | Test plans |
