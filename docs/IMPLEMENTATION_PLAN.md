# Backend Implementation Plan

**Expense Management & Approval Platform — Phased Build Guide**

Document purpose: Break the entire backend implementation into small, verifiable phases. Each phase is self-contained — implement it, verify it passes its completion criteria, then proceed to the next. This document is derived from the [PRD](./PRD.md), [Technical Design](./TECHNICAL_DESIGN.md), [Database Design](./DATABASE_DESIGN.md), [Business Rules](./BUSINESS_RULES.md), and [API Specification](./API_SPECIFICATION.md).

> **How to use this document:** Ask the AI to implement one phase at a time. After each phase, run the verification steps before moving on. If a phase fails verification, fix it before proceeding — later phases depend on earlier ones.

---

## Table of Contents

1. [Phase Overview](#phase-overview)
2. [Dependency Graph](#dependency-graph)
3. [Phase 1 – Project Initialization](#phase-1--project-initialization)
4. [Phase 2 – Database Setup](#phase-2--database-setup)
5. [Phase 3 – Authentication](#phase-3--authentication)
6. [Phase 4 – Authorization & User Management](#phase-4--authorization--user-management)
7. [Phase 5 – Expense Management](#phase-5--expense-management)
8. [Phase 6 – Workflow Engine](#phase-6--workflow-engine)
9. [Phase 7 – Audit History](#phase-7--audit-history)
10. [Phase 8 – Dashboard](#phase-8--dashboard)
11. [Phase 9 – Real-Time Updates](#phase-9--real-time-updates)
12. [Phase 10 – Backend Verification](#phase-10--backend-verification)

---

## Phase Overview

| Phase | Name | Endpoints | Estimated Tasks | Dependencies |
|---|---|---|---|---|
| 1 | Project Initialization | 1 (health check) | 12 | None |
| 2 | Database Setup | 0 | 8 | Phase 1 |
| 3 | Authentication | 2 | 10 | Phase 2 |
| 4 | Authorization & User Management | 3 | 8 | Phase 3 |
| 5 | Expense Management | 5 | 12 | Phase 4 |
| 6 | Workflow Engine | 3 | 11 | Phase 5 |
| 7 | Audit History | 1 | 6 | Phase 6 |
| 8 | Dashboard | 1 | 5 | Phase 5 |
| 9 | Real-Time Updates | 1 | 7 | Phase 6 |
| 10 | Backend Verification | 0 | 10 | All phases |
| | **Total** | **16 + health** | **89** | |

---

## Dependency Graph

```
Phase 1 (Init)
    │
    ▼
Phase 2 (Database)
    │
    ▼
Phase 3 (Auth)
    │
    ▼
Phase 4 (Authorization + Users)
    │
    ▼
Phase 5 (Expense CRUD) ─────────────────┐
    │                                     │
    ├──────────────┐                      │
    ▼              ▼                      ▼
Phase 6 (Workflow) Phase 8 (Dashboard)   
    │
    ├──────────────┐
    ▼              ▼
Phase 7 (History)  Phase 9 (SSE)
    │              │
    └──────┬───────┘
           ▼
    Phase 10 (Verification)
```

---

## Phase 1 – Project Initialization

**Goal:** A running Express + TypeScript server with environment validation, structured logging, global error handling, and a health-check endpoint that returns `200 OK`.

**Reference docs:** [Technical Design §1, §3, §7, §9, §11](./TECHNICAL_DESIGN.md)

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 1.1 | Initialize npm project | `package.json` | `npm init -y`; set `"name"`, `"version"`, `"scripts"` |
| 1.2 | Install production dependencies | `package.json`, `package-lock.json` | `express`, `cors`, `dotenv`, `pino`, `pino-http`, `zod`, `uuid` |
| 1.3 | Install dev dependencies | `package.json` | `typescript`, `ts-node`, `tsx`, `@types/express`, `@types/cors`, `@types/uuid`, `eslint`, `prettier`, `eslint-config-prettier` |
| 1.4 | Configure TypeScript | `tsconfig.json` | Target ES2022, module NodeNext, strict mode, `outDir: ./dist`, `rootDir: ./src` |
| 1.5 | Configure ESLint + Prettier | `.eslintrc.json`, `.prettierrc` | TypeScript parser, Prettier integration, no-unused-vars warning |
| 1.6 | Create `.env.example` and `.gitignore` | `.env.example`, `.gitignore` | All env vars with placeholder values; ignore `node_modules`, `dist`, `.env`, `coverage` |
| 1.7 | Implement Zod env config loader | `src/config/env.ts` | Validate `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `BCRYPT_SALT_ROUNDS`, `LOG_LEVEL`, `CORS_ORIGIN`, `AUTO_APPROVE_THRESHOLD` |
| 1.8 | Implement Pino logger | `src/utils/logger.ts` | Pino instance with level from env, `pino-pretty` in dev, redact sensitive fields |
| 1.9 | Implement custom error classes | `src/errors/app-error.ts` | `AppError`, `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError` |
| 1.10 | Implement global error handler middleware | `src/middleware/error-handler.ts` | Catch `AppError` subclasses → structured JSON; unexpected errors → generic 500 |
| 1.11 | Implement request-id middleware | `src/middleware/request-id.ts` | Generate UUID v4; set `X-Request-Id` header; attach to `req.id` |
| 1.12 | Create Express app and server entry | `src/app.ts`, `src/server.ts` | App factory with CORS, JSON parser, pino-http, request-id, health route, error handler. Server starts listening on `PORT` |

### Health-Check Endpoint

```
GET /api/health → 200 { "success": true, "data": { "status": "ok", "timestamp": "..." } }
```

### npm Scripts

```json
{
  "dev": "tsx watch src/server.ts",
  "build": "tsc",
  "start": "node dist/server.js",
  "lint": "eslint src/",
  "format": "prettier --write src/"
}
```

### Completion Criteria

- [ ] `npm run dev` starts the server without errors
- [ ] `GET http://localhost:3000/api/health` returns `200` with JSON body
- [ ] Invalid/missing `JWT_SECRET` causes a Zod validation error on startup (env validation works)
- [ ] Requesting a non-existent route returns `404` with the standard error envelope
- [ ] `npm run lint` passes with no errors
- [ ] `npm run build` compiles TypeScript to `dist/` without errors
- [ ] Pino logs request method, URL, status code, and response time for every request

### Verification Commands

```bash
# Start server
npm run dev

# Test health endpoint
curl http://localhost:3000/api/health

# Test 404 handling
curl http://localhost:3000/api/nonexistent

# Build check
npm run build

# Lint check
npm run lint
```

---

## Phase 2 – Database Setup

**Goal:** PostgreSQL running in Docker, Prisma schema with all three tables, migrations applied, seed data inserted, and database connectivity verified from the Express app.

**Reference docs:** [Database Design](./DATABASE_DESIGN.md) (complete), [Technical Design §13](./TECHNICAL_DESIGN.md)

### Prerequisites

- Phase 1 complete and verified
- Docker and Docker Compose installed locally

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 2.1 | Create Docker Compose for PostgreSQL | `docker-compose.yml` | `postgres:16-alpine` service with health check, volume, port 5432 |
| 2.2 | Install Prisma dependencies | `package.json` | `prisma` (dev), `@prisma/client` (prod) |
| 2.3 | Write Prisma schema | `prisma/schema.prisma` | All 4 enums (`UserRole`, `UserStatus`, `ExpenseStatus`, `ExpensePriority`), 3 models (`User`, `Expense`, `ExpenseHistory`) with all columns, relations, indexes per Database Design §7 |
| 2.4 | Generate initial migration | `prisma/migrations/` | `npx prisma migrate dev --name init` — creates all tables, enums, indexes, FKs, check constraints |
| 2.5 | Create Prisma client singleton | `src/utils/prisma.ts` | Shared `PrismaClient` instance; log queries in development |
| 2.6 | Write seed script | `prisma/seed.ts` | 3 users (John, Jane, Admin), 5 expenses in various statuses, corresponding history entries per Database Design §9 |
| 2.7 | Configure seed in package.json | `package.json` | `"prisma": { "seed": "tsx prisma/seed.ts" }` |
| 2.8 | Add DB connectivity check to health endpoint | `src/app.ts` | Health endpoint runs `prisma.$queryRaw` to verify DB connection |

### Completion Criteria

- [ ] `docker compose up -d db` starts PostgreSQL and health check passes
- [ ] `npx prisma migrate dev` applies migrations without errors
- [ ] `npx prisma db seed` inserts all seed data without errors
- [ ] `npx prisma studio` shows all 3 tables with correct data
- [ ] Health endpoint returns `200` confirming DB connectivity
- [ ] The `users` table has 3 rows, `expenses` has 5 rows, `expense_history` has the correct number of history entries
- [ ] Email uniqueness constraint works: attempting to insert a duplicate email fails

### Verification Commands

```bash
# Start PostgreSQL
docker compose up -d db

# Apply migrations
npx prisma migrate dev --name init

# Seed data
npx prisma db seed

# Browse data
npx prisma studio

# Verify from API
curl http://localhost:3000/api/health
```

---

## Phase 3 – Authentication

**Goal:** Users can log in with email/password, receive a JWT, and access protected endpoints. The `authenticate` middleware verifies tokens and attaches the user to the request.

**Reference docs:** [Technical Design §5](./TECHNICAL_DESIGN.md), [Business Rules §9](./BUSINESS_RULES.md), [API Spec §3](./API_SPECIFICATION.md)

### Prerequisites

- Phase 2 complete: database running, seed data present

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 3.1 | Install auth dependencies | `package.json` | `bcrypt`, `jsonwebtoken`, `@types/bcrypt`, `@types/jsonwebtoken` |
| 3.2 | Implement password utilities | `src/utils/password.ts` | `hashPassword(plain)` and `comparePassword(plain, hash)` using bcrypt with configurable salt rounds |
| 3.3 | Implement JWT utilities | `src/utils/jwt.ts` | `signToken(payload)` and `verifyToken(token)` using `JWT_SECRET` and `JWT_EXPIRES_IN` from env |
| 3.4 | Create auth Zod schemas | `src/schemas/auth.schema.ts` | `loginSchema`: `{ email: z.string().email(), password: z.string().min(1) }` |
| 3.5 | Implement validation middleware | `src/middleware/validate.ts` | Generic factory: `validate({ body?, query?, params? })` → runs Zod `.parse()`, catches `ZodError` → `BadRequestError` with field-level details |
| 3.6 | Implement auth service | `src/services/auth.service.ts` | `login(email, password)`: find user by email → check status ACTIVE → compare password → sign JWT → return token + user (excluding `password_hash`). `getCurrentUser(userId)`: fetch user by ID |
| 3.7 | Implement auth controller | `src/controllers/auth.controller.ts` | `login` handler: validate → delegate to service → `200` with token + user. `me` handler: return `req.user` |
| 3.8 | Implement authenticate middleware | `src/middleware/authenticate.ts` | Extract `Bearer` token → `verifyToken` → fetch user from DB → attach to `req.user` → `next()`. Fail → `UnauthorizedError` |
| 3.9 | Extend Express Request type | `src/types/express.d.ts` | Augment `Request` with `user?: { id, name, email, role, status }` and `id?: string` |
| 3.10 | Register auth routes | `src/routes/auth.routes.ts`, `src/routes/index.ts` | `POST /api/auth/login` (public), `GET /api/auth/me` (protected) |

### Business Rules Enforced

- `AUTH-1`: Email + password required
- `AUTH-2`: Invalid credentials → 401 with generic message
- `AUTH-3`: Inactive user → 401
- `AUTH-4`: JWT returned on success
- `AUTH-7`, `AUTH-8`: Expired/malformed token → 401
- `AUTH-9`: `/me` returns profile without `password_hash`
- `AUTH-10`: `password_hash` never in any response

### Completion Criteria

- [ ] `POST /api/auth/login` with valid credentials returns `200` + JWT + user object
- [ ] `POST /api/auth/login` with wrong password returns `401` with `"Invalid email or password"`
- [ ] `POST /api/auth/login` with non-existent email returns `401` (same generic message)
- [ ] `POST /api/auth/login` with missing fields returns `400` with validation details
- [ ] `GET /api/auth/me` with valid token returns `200` + user profile (no `password_hash`)
- [ ] `GET /api/auth/me` without token returns `401`
- [ ] `GET /api/auth/me` with expired/invalid token returns `401`
- [ ] JWT contains `sub` (user ID) and `role` claims

### Verification Commands

```bash
# Login as user
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'

# Save token and test /me
TOKEN="<paste_token_here>"
curl http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $TOKEN"

# Test invalid credentials
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"wrong"}'

# Test missing fields
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{}'

# Test no auth header
curl http://localhost:3000/api/auth/me
```

---

## Phase 4 – Authorization & User Management

**Goal:** RBAC middleware enforces role-based access. Admin-only user management endpoints work. Ownership check utility is ready for expense endpoints.

**Reference docs:** [Technical Design §6](./TECHNICAL_DESIGN.md), [Business Rules §10](./BUSINESS_RULES.md), [API Spec §4](./API_SPECIFICATION.md)

### Prerequisites

- Phase 3 complete: authentication working, JWT middleware in place

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 4.1 | Implement authorize middleware | `src/middleware/authorize.ts` | Factory: `authorize(...roles: Role[])` → check `req.user.role` → `ForbiddenError` if not in list |
| 4.2 | Create user Zod schemas | `src/schemas/user.schema.ts` | `updateUserSchema`: optional `name`, `role`, `status`. `userListQuerySchema`: `page`, `pageSize`, `search`, `role`, `status` |
| 4.3 | Implement user service | `src/services/user.service.ts` | `list(query)`: paginated user list (excluding `password_hash`). `getById(id)`: single user. `update(id, data)`: partial update. All exclude `password_hash` from selects |
| 4.4 | Implement user controller | `src/controllers/user.controller.ts` | `list`, `getById`, `update` handlers — delegate to service, return standard envelope |
| 4.5 | Register user routes | `src/routes/user.routes.ts`, `src/routes/index.ts` | All 3 routes use `authenticate` + `authorize(Role.ADMIN)` |
| 4.6 | Implement pagination utility | `src/utils/pagination.ts` | `buildPaginationMeta(page, pageSize, totalCount)` → `{ page, pageSize, totalCount, totalPages }`. `calculateOffset(page, pageSize)` → skip value |
| 4.7 | Create shared types | `src/types/common.ts` | `PaginationMeta`, `PaginatedResponse<T>`, `ApiResponse<T>` interfaces |
| 4.8 | Test ADMIN-only enforcement | — | Verify USER calling user endpoints gets 403 |

### Business Rules Enforced

- `AUTHZ-1`: Two roles: `USER`, `ADMIN`
- `AUTHZ-2`: Backend is the authority
- `AUTHZ-5`: User management is ADMIN-exclusive
- `USR-1` through `USR-6`: Admin CRUD, no password exposure, email uniqueness

### Completion Criteria

- [ ] `GET /api/users` as ADMIN returns `200` with paginated user list (no `password_hash`)
- [ ] `GET /api/users` as USER returns `403 Forbidden`
- [ ] `GET /api/users/:id` as ADMIN returns a single user
- [ ] `GET /api/users/999` returns `404`
- [ ] `PATCH /api/users/:id` as ADMIN with `{ "status": "INACTIVE" }` updates the user
- [ ] `PATCH /api/users/:id` as USER returns `403`
- [ ] Pagination meta is correct: `page`, `pageSize`, `totalCount`, `totalPages`

### Verification Commands

```bash
# Login as admin
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}' | jq -r '.data.token')

# List users (admin)
curl http://localhost:3000/api/users -H "Authorization: Bearer $ADMIN_TOKEN"

# Login as user
USER_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}' | jq -r '.data.token')

# List users (user - should 403)
curl http://localhost:3000/api/users -H "Authorization: Bearer $USER_TOKEN"
```

---

## Phase 5 – Expense Management

**Goal:** Full CRUD for expenses with search, filtering, sorting, pagination, Zod validation, ownership enforcement, and DRAFT-only edit/delete restrictions.

**Reference docs:** [Business Rules §2, §7, §8, §13](./BUSINESS_RULES.md), [API Spec §5](./API_SPECIFICATION.md)

### Prerequisites

- Phase 4 complete: authorization middleware, pagination utility, user service

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 5.1 | Create expense Zod schemas | `src/schemas/expense.schema.ts` | `createExpenseSchema`: all required fields with validation. `updateExpenseSchema`: all fields optional (partial). `expenseListQuerySchema`: page, pageSize, search, status, department, sortBy, sortOrder. `expenseIdParamSchema`: `{ id: z.coerce.number().int().positive() }` |
| 5.2 | Implement expense service — create | `src/services/expense.service.ts` | `create(userId, data)`: force `status=DRAFT`, set `employee_id` and `created_by` from userId. Run in `$transaction` with initial `CREATED` history entry |
| 5.3 | Implement expense service — list | `src/services/expense.service.ts` | `list(userId, role, query)`: USER sees own only, ADMIN sees all. Apply search (ILIKE on title, description), status filter, department filter, sorting, pagination |
| 5.4 | Implement expense service — getById | `src/services/expense.service.ts` | `getById(expenseId, userId, role)`: fetch expense, check ownership for USER, include employee relation |
| 5.5 | Implement expense service — update | `src/services/expense.service.ts` | `update(expenseId, userId, role, data)`: check DRAFT status (409 if not), check ownership for USER, strip `status`/`employeeId`/`createdBy`, partial update |
| 5.6 | Implement expense service — delete | `src/services/expense.service.ts` | `delete(expenseId, userId, role)`: check DRAFT status (409 if not), check ownership for USER, delete (CASCADE handles history) |
| 5.7 | Implement expense controller | `src/controllers/expense.controller.ts` | `create`, `list`, `getById`, `update`, `delete` handlers — extract validated input, delegate to service, format responses |
| 5.8 | Register expense CRUD routes | `src/routes/expense.routes.ts`, `src/routes/index.ts` | All routes use `authenticate`. Apply `validate()` with appropriate schemas |
| 5.9 | Implement ownership check helper | `src/services/expense.service.ts` | Private method: `assertOwnership(expense, userId, role)` → `ForbiddenError` if USER and not owner |
| 5.10 | Implement DRAFT status check helper | `src/services/expense.service.ts` | Private method: `assertDraftStatus(expense, action)` → `ConflictError` if not DRAFT |
| 5.11 | Test search and filters | — | Verify ILIKE search, status filter, department filter, combined filters |
| 5.12 | Test sorting and pagination | — | Verify sortBy, sortOrder, page boundaries, empty results |

### Business Rules Enforced

- `EXP-CREATE-1` through `EXP-CREATE-5`: DRAFT default, ownership, history, transaction
- `EXP-EDIT-1` through `EXP-EDIT-5`: DRAFT-only, ownership, no status change
- `EXP-DEL-1` through `EXP-DEL-4`: DRAFT-only, ownership, cascade
- `CRUD-R-1` through `CRUD-R-11`: Visibility, search, filter, sort, pagination
- `OWN-1` through `OWN-5`: Ownership enforcement
- `VAL-1` through `VAL-4`: Zod validation, field-level errors

### Completion Criteria

- [ ] `POST /api/expenses` creates an expense with status `DRAFT` and returns `201`
- [ ] `POST /api/expenses` with missing fields returns `400` with field-level errors
- [ ] `POST /api/expenses` with `amount: 0` returns `400`
- [ ] `GET /api/expenses` as USER returns only their own expenses
- [ ] `GET /api/expenses` as ADMIN returns all expenses
- [ ] `GET /api/expenses?search=travel` returns matching results
- [ ] `GET /api/expenses?status=DRAFT&department=Sales` filters correctly
- [ ] `GET /api/expenses?sortBy=amount&sortOrder=asc` sorts correctly
- [ ] `GET /api/expenses?page=1&pageSize=2` paginates correctly with correct `meta`
- [ ] `GET /api/expenses/:id` as USER for another user's expense returns `403`
- [ ] `GET /api/expenses/999` returns `404`
- [ ] `PATCH /api/expenses/:id` on a DRAFT expense updates and returns `200`
- [ ] `PATCH /api/expenses/:id` on a non-DRAFT expense returns `409`
- [ ] `DELETE /api/expenses/:id` on a DRAFT expense returns `200`
- [ ] `DELETE /api/expenses/:id` on a non-DRAFT expense returns `409`
- [ ] Creating an expense also inserts a `CREATED` history entry

### Verification Commands

```bash
# Create expense
curl -X POST http://localhost:3000/api/expenses \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Test Expense","department":"Engineering","category":"Supplies","amount":2500,"expenseDate":"2026-11-15","priority":"LOW"}'

# List with filters
curl "http://localhost:3000/api/expenses?status=DRAFT&sortBy=amount&sortOrder=desc" \
  -H "Authorization: Bearer $USER_TOKEN"

# Update (save the ID from create)
curl -X PATCH http://localhost:3000/api/expenses/1 \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount":3000}'

# Delete
curl -X DELETE http://localhost:3000/api/expenses/1 \
  -H "Authorization: Bearer $USER_TOKEN"
```

---

## Phase 6 – Workflow Engine

**Goal:** The deterministic state machine processes expense submissions, automatic approvals (< ₹5,000), manual approvals, and rejections — all with transactional consistency and proper error handling.

**Reference docs:** [Business Rules §3, §4, §5, §6](./BUSINESS_RULES.md), [API Spec §6](./API_SPECIFICATION.md)

### Prerequisites

- Phase 5 complete: expense CRUD working, expense service exists

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 6.1 | Implement state machine | `src/services/workflow.service.ts` | `TRANSITIONS` map defining all valid from→to pairs. `assertTransition(from, to)` → `ConflictError` on invalid transition |
| 6.2 | Implement transition history builder | `src/services/workflow.service.ts` | `buildTransitionHistory(fromStatus, toStatus, userId, comments?)` → generates the array of history entries for each intermediate step |
| 6.3 | Implement submit — auto-approval chain | `src/services/expense.service.ts` | `submit(expenseId, userId, role)`: validate DRAFT status + ownership → within `$transaction`: if `amount < AUTO_APPROVE_THRESHOLD` chain DRAFT→SUBMITTED→PROCESSING→APPROVED→COMPLETED with 4 history entries |
| 6.4 | Implement submit — manual approval chain | `src/services/expense.service.ts` | Same `submit` method: if `amount >= AUTO_APPROVE_THRESHOLD` chain DRAFT→SUBMITTED→PROCESSING→APPROVAL_REQUIRED with 3 history entries |
| 6.5 | Implement approve | `src/services/expense.service.ts` | `approve(expenseId, userId, role, comments?)`: validate ADMIN role, validate APPROVAL_REQUIRED status, block self-approval → within `$transaction`: APPROVAL_REQUIRED→APPROVED→COMPLETED with 2 history entries |
| 6.6 | Implement reject | `src/services/expense.service.ts` | `reject(expenseId, userId, role, comments)`: validate ADMIN role, validate APPROVAL_REQUIRED status, require comments, block self-rejection → within `$transaction`: APPROVAL_REQUIRED→REJECTED with 1 history entry |
| 6.7 | Create reject Zod schema | `src/schemas/expense.schema.ts` | `rejectExpenseSchema`: `{ comments: z.string().min(1, "Rejection comment is required") }`. `approveExpenseSchema`: `{ comments: z.string().optional() }` |
| 6.8 | Implement workflow controller methods | `src/controllers/expense.controller.ts` | `submit`, `approve`, `reject` handlers |
| 6.9 | Register workflow routes | `src/routes/expense.routes.ts` | `POST /:id/submit` (any auth), `POST /:id/approve` (ADMIN), `POST /:id/reject` (ADMIN + validate body) |
| 6.10 | Test concurrency: double-submit | — | Submitting an already-submitted expense returns 409 |
| 6.11 | Test concurrency: double-approve | — | Approving an already-approved expense returns 409 |

### Business Rules Enforced

- `WF-TRANS-1` through `WF-TRANS-3`: Valid transitions only, 409 on invalid
- `AUTO-1` through `AUTO-8`: Threshold, chain, atomicity, system actor
- `APPR-1` through `APPR-7`: ADMIN-only, APPROVAL_REQUIRED status check, self-approval blocked
- `REJ-1` through `REJ-9`: ADMIN-only, mandatory comment, terminal state
- `AUTHZ-6`, `AUTHZ-7`: Self-approval/rejection prevention
- `TXN-1` through `TXN-5`: Transactional writes, double-submit/approve protection

### Completion Criteria

- [ ] `POST /expenses/:id/submit` on a ₹2,500 expense → status becomes `COMPLETED` (auto-approved)
- [ ] `POST /expenses/:id/submit` on a ₹12,500 expense → status becomes `APPROVAL_REQUIRED`
- [ ] `POST /expenses/:id/submit` on a non-DRAFT expense → `409 Conflict`
- [ ] `POST /expenses/:id/submit` by non-owner USER → `403 Forbidden`
- [ ] `POST /expenses/:id/approve` as ADMIN → status becomes `COMPLETED`
- [ ] `POST /expenses/:id/approve` as USER → `403 Forbidden`
- [ ] `POST /expenses/:id/approve` by ADMIN who owns the expense → `403` self-approval blocked
- [ ] `POST /expenses/:id/approve` on non-APPROVAL_REQUIRED expense → `409`
- [ ] `POST /expenses/:id/reject` as ADMIN with comment → status becomes `REJECTED`
- [ ] `POST /expenses/:id/reject` without comment → `400 Bad Request`
- [ ] `POST /expenses/:id/reject` on REJECTED expense → `409` (terminal state)
- [ ] Double-submit returns `409` (not silent success)
- [ ] Database has correct history entries for each workflow path
- [ ] Threshold edge cases: ₹4,999.99 auto-approves, ₹5,000.00 requires approval

### Verification Commands

```bash
# Create and submit low-value expense (auto-approve)
curl -X POST http://localhost:3000/api/expenses \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Low Value","department":"Engineering","category":"Supplies","amount":2500,"expenseDate":"2026-11-15","priority":"LOW"}'
# Note the ID, then:
curl -X POST http://localhost:3000/api/expenses/<ID>/submit \
  -H "Authorization: Bearer $USER_TOKEN"
# Should return status: COMPLETED

# Create and submit high-value expense (manual approval)
curl -X POST http://localhost:3000/api/expenses \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"High Value","department":"Sales","category":"Travel","amount":12500,"expenseDate":"2026-11-10","priority":"HIGH"}'
# Note the ID, then:
curl -X POST http://localhost:3000/api/expenses/<ID>/submit \
  -H "Authorization: Bearer $USER_TOKEN"
# Should return status: APPROVAL_REQUIRED

# Admin approves
curl -X POST http://localhost:3000/api/expenses/<ID>/approve \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
# Should return status: COMPLETED

# Admin rejects (create another expense first)
curl -X POST http://localhost:3000/api/expenses/<ID>/reject \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"comments":"Missing receipts"}'
# Should return status: REJECTED
```

---

## Phase 7 – Audit History

**Goal:** The history retrieval endpoint returns the complete, chronologically ordered audit trail for any expense, with performer details.

**Reference docs:** [Business Rules §11](./BUSINESS_RULES.md), [API Spec §7](./API_SPECIFICATION.md)

### Prerequisites

- Phase 6 complete: workflow engine creates history entries transactionally

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 7.1 | Implement history service method | `src/services/expense.service.ts` | `getHistory(expenseId, userId, role)`: check expense exists (404), check ownership for USER (403), fetch history ordered by `created_at ASC` with `performer` relation (name only) |
| 7.2 | Implement history controller method | `src/controllers/expense.controller.ts` | `getHistory` handler: delegate to service, return array in standard envelope |
| 7.3 | Register history route | `src/routes/expense.routes.ts` | `GET /api/expenses/:id/history` (authenticated, any role) |
| 7.4 | Verify CREATED entry | — | Every expense has a `CREATED` entry with `fromStatus: null` |
| 7.5 | Verify auto-approval history | — | Low-value expense has 5 entries: CREATED, SUBMITTED, PROCESSING, AUTO_APPROVED, COMPLETED |
| 7.6 | Verify rejection history | — | Rejected expense has comment preserved in the REJECTED history entry |

### Business Rules Enforced

- `HIST-1` through `HIST-8`: Every transition recorded, immutable, chronological, performer included
- `OWN-2`, `OWN-3`: USER sees own history only, ADMIN sees any

### Completion Criteria

- [ ] `GET /api/expenses/:id/history` returns chronologically ordered entries
- [ ] Each entry includes `performer.name`
- [ ] Auto-approved expense has 5 history entries (CREATED + 4 transitions)
- [ ] Manually approved expense has 6 history entries (CREATED + 3 submit + 2 approve)
- [ ] Rejected expense has the rejection comment in the history entry
- [ ] First entry always has `fromStatus: null`, `action: "CREATED"`
- [ ] USER accessing another user's expense history → `403`
- [ ] Non-existent expense → `404`

### Verification Commands

```bash
# Get history for an expense
curl http://localhost:3000/api/expenses/<ID>/history \
  -H "Authorization: Bearer $USER_TOKEN"

# Verify as admin (any expense)
curl http://localhost:3000/api/expenses/<ID>/history \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

## Phase 8 – Dashboard

**Goal:** A single endpoint returns aggregated expense statistics (total count, total amount, count by status) scoped by user role.

**Reference docs:** [Business Rules §12](./BUSINESS_RULES.md), [API Spec §8](./API_SPECIFICATION.md)

### Prerequisites

- Phase 5 complete: expenses exist in the database

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 8.1 | Implement dashboard service | `src/services/expense.service.ts` or `src/services/dashboard.service.ts` | `getStats(userId, role)`: USER → scoped to own expenses, ADMIN → all expenses. Aggregate `totalExpenses`, `totalAmount`, `byStatus` (all 8 statuses, default 0) |
| 8.2 | Implement dashboard controller | `src/controllers/expense.controller.ts` or `src/controllers/dashboard.controller.ts` | `getStats` handler |
| 8.3 | Register dashboard route | `src/routes/dashboard.routes.ts`, `src/routes/index.ts` | `GET /api/dashboard/stats` (authenticated, any role) |
| 8.4 | Ensure all 8 statuses present | — | Even statuses with zero count must appear in response |
| 8.5 | Verify role-based scoping | — | USER stats match their own expenses, ADMIN stats match all expenses |

### Business Rules Enforced

- `DASH-1` through `DASH-5`: Backend-driven, role-scoped, real-time, all statuses present

### Completion Criteria

- [ ] `GET /api/dashboard/stats` as USER returns stats for own expenses only
- [ ] `GET /api/dashboard/stats` as ADMIN returns aggregate stats for all expenses
- [ ] Response includes `totalExpenses`, `totalAmount`, `byStatus` with all 8 keys
- [ ] `byStatus` values match actual database counts
- [ ] Statuses with zero expenses return `0` (not omitted)
- [ ] Unauthenticated request → `401`

### Verification Commands

```bash
# Dashboard as user
curl http://localhost:3000/api/dashboard/stats \
  -H "Authorization: Bearer $USER_TOKEN"

# Dashboard as admin
curl http://localhost:3000/api/dashboard/stats \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

## Phase 9 – Real-Time Updates

**Goal:** An SSE endpoint streams workflow status change events to connected clients in real-time.

**Reference docs:** [Technical Design §10](./TECHNICAL_DESIGN.md), [Business Rules §14](./BUSINESS_RULES.md), [API Spec §9](./API_SPECIFICATION.md)

### Prerequisites

- Phase 6 complete: workflow engine exists and transitions are working

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 9.1 | Implement SSE event emitter | `src/events/emitter.ts` | Singleton `EventEmitter`. Type: `ExpenseStatusEvent` with `expenseId`, `fromStatus`, `toStatus`, `performedBy`, `timestamp` |
| 9.2 | Implement SSE connection handler | `src/events/sse.handler.ts` | `sseHandler(req, res)`: set SSE headers, send `connected` event, subscribe to emitter, 30s heartbeat, cleanup on `close` |
| 9.3 | Support token via query parameter | `src/events/sse.handler.ts` or `src/middleware/authenticate.ts` | Allow `?token=<jwt>` as fallback for `EventSource` (which doesn't support custom headers) |
| 9.4 | Register SSE route | `src/routes/events.routes.ts`, `src/routes/index.ts` | `GET /api/events/stream` (authenticated) |
| 9.5 | Publish events from workflow service | `src/services/expense.service.ts` | After each workflow transaction commits, call `sseEmitter.emit("expense:status_change", event)`. Auto-approval chains emit one consolidated event |
| 9.6 | Test SSE connection lifecycle | — | Connect → receive `connected` → trigger a workflow action → receive event → disconnect → no leaked listeners |
| 9.7 | Test heartbeat | — | Verify `: heartbeat\n\n` comment is sent every 30 seconds |

### Business Rules Enforced

- `SSE-1` through `SSE-7`: Post-commit events, broadcast, single event for chains, heartbeat, auth required, cleanup

### Completion Criteria

- [ ] `GET /api/events/stream` with valid token opens an SSE connection
- [ ] `event: connected` is received immediately on connection
- [ ] Submitting an expense (from another terminal/client) triggers an `expense_status_change` event
- [ ] Auto-approval emits a single event (not 4 events)
- [ ] Admin approval emits an event
- [ ] Admin rejection emits an event
- [ ] Heartbeat comments appear every ~30 seconds
- [ ] Closing the connection cleans up the listener (no memory leak)
- [ ] Unauthenticated request → `401`

### Verification Commands

```bash
# Open SSE stream (keep running in one terminal)
curl -N http://localhost:3000/api/events/stream?token=$USER_TOKEN

# In another terminal, submit an expense
curl -X POST http://localhost:3000/api/expenses/<ID>/submit \
  -H "Authorization: Bearer $USER_TOKEN"

# Observe the event in the first terminal
```

---

## Phase 10 – Backend Verification

**Goal:** Comprehensive testing, Swagger documentation, Docker Compose for the full stack, README, and end-to-end workflow verification matching the PRD's reviewer test script.

**Reference docs:** [Technical Design §12, §13](./TECHNICAL_DESIGN.md), [PRD §Reviewer Test Script](./PRD.md)

### Prerequisites

- All previous phases complete and individually verified

### Tasks

| # | Task | Files Created/Modified | Description |
|---|---|---|---|
| 10.1 | Install test dependencies | `package.json` | `jest`, `ts-jest`, `@types/jest`, `supertest`, `@types/supertest` |
| 10.2 | Configure Jest | `jest.config.ts` | `ts-jest` preset, test environment `node`, test match pattern, coverage thresholds |
| 10.3 | Create test helpers | `tests/helpers/setup.ts`, `tests/helpers/factories.ts` | DB setup/teardown (truncate tables between tests), factory functions for creating test users and expenses |
| 10.4 | Write auth integration tests | `tests/integration/auth.test.ts` | Login success, login failure, /me with valid token, /me without token, inactive user login |
| 10.5 | Write expense CRUD integration tests | `tests/integration/expense.test.ts` | Create, list (search/filter/sort/pagination), get, update, delete; ownership checks; DRAFT-only restrictions |
| 10.6 | Write workflow integration tests | `tests/integration/workflow.test.ts` | Auto-approval, manual approval, rejection, invalid transitions (409), USER calling approve (403), self-approval blocked (403), double-submit (409) |
| 10.7 | Add Swagger documentation | `src/app.ts`, JSDoc annotations | Install `swagger-ui-express`, `swagger-jsdoc`. Configure Swagger at `/api/docs`. Add JSDoc `@openapi` annotations to route files |
| 10.8 | Finalize Dockerfile | `Dockerfile` | Multi-stage build: build stage (npm ci, prisma generate, tsc) → production stage (npm ci --omit=dev, copy dist + prisma, migrate deploy + start) |
| 10.9 | Finalize Docker Compose | `docker-compose.yml` | Add `api` service: build context, depends_on db with healthcheck, environment variables, port 3000 |
| 10.10 | Write README | `README.md` | Architecture overview, tech stack, setup instructions, environment variables, database setup, run/test commands, test credentials, Docker instructions, API documentation link |

### Test Scenarios (from PRD Reviewer Script)

| # | Scenario | Expected Result |
|---|---|---|
| 1 | Login as User (john@example.com / password123) | 200 + JWT |
| 2 | Create expense below ₹5,000 | 201, status: DRAFT |
| 3 | Submit low-value expense | 200, status: COMPLETED (auto-approved) |
| 4 | Verify expense persisted in list | Appears in GET /expenses |
| 5 | Create expense ≥ ₹5,000 | 201, status: DRAFT |
| 6 | Submit high-value expense | 200, status: APPROVAL_REQUIRED |
| 7 | Login as Admin (admin@example.com / admin123) | 200 + JWT |
| 8 | Approve the pending expense | 200, status: COMPLETED |
| 9 | Create + submit another high-value expense, reject with comment | 200, status: REJECTED, comment in history |
| 10 | Verify all history entries are correct | Chronological, correct actions/actors |
| 11 | User calls approve endpoint | 403 Forbidden |
| 12 | Dashboard stats match database | Counts are accurate |
| 13 | Search/filter/pagination work | Correct results |
| 14 | Docker Compose starts successfully | `docker compose up --build` → healthy |
| 15 | Automated tests pass | `npm test` → all green |

### npm Scripts (final)

```json
{
  "dev": "tsx watch src/server.ts",
  "build": "tsc",
  "start": "node dist/server.js",
  "lint": "eslint src/",
  "format": "prettier --write src/",
  "test": "jest",
  "test:unit": "jest tests/unit",
  "test:integration": "jest tests/integration",
  "test:coverage": "jest --coverage",
  "test:watch": "jest --watch",
  "db:migrate": "npx prisma migrate dev",
  "db:seed": "npx prisma db seed",
  "db:reset": "npx prisma migrate reset",
  "db:studio": "npx prisma studio"
}
```

### Completion Criteria

- [ ] `npm test` — all tests pass
- [ ] `npm run test:coverage` — coverage meets thresholds (branches ≥ 70%, lines ≥ 80%)
- [ ] `docker compose up --build` — both `db` and `api` services start and become healthy
- [ ] `docker compose exec api npx prisma db seed` — seed data loads in Docker
- [ ] Swagger UI accessible at `http://localhost:3000/api/docs`
- [ ] README contains all required sections: architecture, setup, env vars, run/test, credentials, Docker
- [ ] Full reviewer test script passes manually (scenarios 1–15)
- [ ] No secrets committed to source control (`.env` in `.gitignore`)
- [ ] `npm run lint` passes
- [ ] `npm run build` succeeds

### Verification Commands

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Docker full stack
docker compose up --build -d
docker compose exec api npx prisma db seed

# Verify health
curl http://localhost:3000/api/health

# Open Swagger
open http://localhost:3000/api/docs

# Clean up
docker compose down -v
```

---

## Appendix: File Creation Order

A flat list of every file created across all phases, in the order they should be built:

| Phase | File | Purpose |
|---|---|---|
| 1 | `package.json` | Project manifest and scripts |
| 1 | `tsconfig.json` | TypeScript configuration |
| 1 | `.eslintrc.json` | ESLint rules |
| 1 | `.prettierrc` | Prettier formatting rules |
| 1 | `.gitignore` | Git ignore patterns |
| 1 | `.env.example` | Environment variable template |
| 1 | `src/config/env.ts` | Zod-validated env loader |
| 1 | `src/utils/logger.ts` | Pino logger singleton |
| 1 | `src/errors/app-error.ts` | Custom error class hierarchy |
| 1 | `src/middleware/error-handler.ts` | Global error handler |
| 1 | `src/middleware/request-id.ts` | Request ID middleware |
| 1 | `src/app.ts` | Express app factory |
| 1 | `src/server.ts` | Server entry point |
| 1 | `src/routes/index.ts` | Route aggregator |
| 2 | `docker-compose.yml` | PostgreSQL + API services |
| 2 | `prisma/schema.prisma` | Complete Prisma schema |
| 2 | `prisma/seed.ts` | Seed data script |
| 2 | `src/utils/prisma.ts` | Prisma client singleton |
| 3 | `src/utils/password.ts` | bcrypt hash/compare |
| 3 | `src/utils/jwt.ts` | JWT sign/verify |
| 3 | `src/schemas/auth.schema.ts` | Login validation schema |
| 3 | `src/middleware/validate.ts` | Zod validation middleware |
| 3 | `src/middleware/authenticate.ts` | JWT authentication middleware |
| 3 | `src/types/express.d.ts` | Express type augmentation |
| 3 | `src/services/auth.service.ts` | Auth business logic |
| 3 | `src/controllers/auth.controller.ts` | Auth HTTP handlers |
| 3 | `src/routes/auth.routes.ts` | Auth route definitions |
| 4 | `src/middleware/authorize.ts` | RBAC middleware |
| 4 | `src/schemas/user.schema.ts` | User validation schemas |
| 4 | `src/utils/pagination.ts` | Pagination helpers |
| 4 | `src/types/common.ts` | Shared TypeScript types |
| 4 | `src/services/user.service.ts` | User business logic |
| 4 | `src/controllers/user.controller.ts` | User HTTP handlers |
| 4 | `src/routes/user.routes.ts` | User route definitions |
| 5 | `src/schemas/expense.schema.ts` | Expense validation schemas |
| 5 | `src/services/expense.service.ts` | Expense CRUD logic |
| 5 | `src/controllers/expense.controller.ts` | Expense HTTP handlers |
| 5 | `src/routes/expense.routes.ts` | Expense route definitions |
| 6 | `src/services/workflow.service.ts` | State machine logic |
| 6 | *(expense.service.ts updated)* | Submit/approve/reject methods |
| 6 | *(expense.routes.ts updated)* | Workflow route additions |
| 7 | *(expense.service.ts updated)* | History retrieval method |
| 7 | *(expense.routes.ts updated)* | History route addition |
| 8 | `src/services/dashboard.service.ts` | Stats aggregation |
| 8 | `src/controllers/dashboard.controller.ts` | Dashboard handler |
| 8 | `src/routes/dashboard.routes.ts` | Dashboard route |
| 9 | `src/events/emitter.ts` | SSE event emitter singleton |
| 9 | `src/events/sse.handler.ts` | SSE connection handler |
| 9 | `src/routes/events.routes.ts` | SSE route |
| 10 | `jest.config.ts` | Jest configuration |
| 10 | `tests/helpers/setup.ts` | Test DB lifecycle |
| 10 | `tests/helpers/factories.ts` | Test data factories |
| 10 | `tests/integration/auth.test.ts` | Auth tests |
| 10 | `tests/integration/expense.test.ts` | Expense tests |
| 10 | `tests/integration/workflow.test.ts` | Workflow tests |
| 10 | `Dockerfile` | Multi-stage production build |
| 10 | `README.md` | Project documentation |
