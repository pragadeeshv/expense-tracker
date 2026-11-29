# Backend Technical Design Document

**Expense Management & Approval Platform — API Server**

Document purpose: Define the technical architecture, conventions, and implementation blueprint for the backend of the Expense Management & Approval Platform as described in the [Product Requirements Document](./PRD.md).

---

## Table of Contents

1. [Technology Stack & Rationale](#1-technology-stack--rationale)
2. [System Architecture](#2-system-architecture)
3. [Backend Folder Structure](#3-backend-folder-structure)
4. [Controller, Service & Persistence Responsibilities](#4-controller-service--persistence-responsibilities)
5. [Authentication Architecture](#5-authentication-architecture)
6. [Authorization Strategy](#6-authorization-strategy)
7. [Error-Handling Strategy](#7-error-handling-strategy)
8. [Input Validation Strategy](#8-input-validation-strategy)
9. [Logging Conventions](#9-logging-conventions)
10. [Real-Time Communication Design](#10-real-time-communication-design)
11. [Environment Configuration](#11-environment-configuration)
12. [Testing Strategy](#12-testing-strategy)
13. [Docker Architecture](#13-docker-architecture)

---

## 1. Technology Stack & Rationale

| Component | Technology | Rationale |
|---|---|---|
| Runtime | Node.js LTS | Non-blocking I/O suited for SSE connections; large ecosystem; PRD-recommended |
| Language | TypeScript | Static typing catches contract mismatches at compile time; aligns with frontend language |
| Framework | Express.js | Minimal, well-understood HTTP framework; trivial middleware composition; PRD-recommended |
| Database | PostgreSQL | Robust relational engine with strong JSON, indexing, and transaction support; PRD-preferred |
| ORM | Prisma | Type-safe query builder, declarative schema, automatic migrations, introspection support |
| Authentication | JWT (jsonwebtoken) | Stateless token-based auth; avoids server-side session storage; widely supported |
| Password Hashing | bcrypt | Industry-standard adaptive hashing; built-in salt generation; resistant to brute-force attacks |
| Validation | Zod | TypeScript-first schema declaration; infers static types from schemas; composable and lightweight |
| Logging | Pino | Structured JSON logging with minimal serialization overhead; child-logger support for request tracing |
| API Documentation | Swagger (swagger-ui-express + swagger-jsdoc) | Interactive documentation from JSDoc annotations; testable directly in the browser |
| Real-Time Updates | Server-Sent Events (SSE) | Native browser support via `EventSource`; simpler than WebSocket for unidirectional server-to-client push; PRD-preferred |
| Testing | Jest + Supertest | Jest provides mocking, snapshots, and coverage; Supertest enables HTTP-level integration tests against Express |
| Code Quality | ESLint + Prettier | ESLint enforces code correctness rules; Prettier enforces consistent formatting; eliminates style debates |
| Containerization | Docker Compose | Orchestrates API + PostgreSQL in a single command; reproducible across machines |
| Package Manager | npm | Ships with Node.js; lockfile ensures deterministic installs |

---

## 2. System Architecture

```
┌────────────────┐         HTTPS / REST          ┌───────────────────────────────────────┐
│                │  ──────────────────────────▶   │            Express Server              │
│  React Client  │                                │                                       │
│                │  ◀────────────── SSE ────────  │  ┌─────────┐  ┌─────────┐  ┌───────┐ │
└────────────────┘                                │  │  Routes  │→ │Services │→ │Prisma │ │
                                                  │  │  + Mid.  │  │ (Biz.)  │  │  ORM  │ │
                                                  │  └─────────┘  └─────────┘  └───┬───┘ │
                                                  │                                │     │
                                                  │  ┌──────────────────────┐      │     │
                                                  │  │  SSE Event Emitter   │      │     │
                                                  │  └──────────────────────┘      │     │
                                                  └────────────────────────────────┼─────┘
                                                                                   │
                                                                                   ▼
                                                                          ┌──────────────┐
                                                                          │  PostgreSQL   │
                                                                          └──────────────┘
```

**Request lifecycle:**

1. Client sends an HTTP request.
2. **Global middleware** runs: CORS, JSON parser, request-id injection, Pino HTTP logger.
3. **Router** matches the path and applies route-specific middleware (auth guard, role guard).
4. **Controller** extracts and validates input (via Zod), then delegates to the service layer.
5. **Service** executes business logic and workflow rules; calls Prisma for persistence.
6. **Prisma** maps operations to SQL, executes within transactions where needed, and returns typed results.
7. **Controller** formats the service response and sends it with the correct HTTP status.
8. If the operation triggers a workflow state change, the service publishes an event through the **SSE Event Emitter** to all subscribed clients.
9. **Global error handler** catches any thrown error, logs it, and returns a consistent error envelope.

---

## 3. Backend Folder Structure

```
expense-tracker-api/
├── prisma/
│   ├── schema.prisma            # Prisma schema (models, enums, relations)
│   ├── migrations/              # Auto-generated SQL migration files
│   └── seed.ts                  # Seed data: sample users, expenses, history
├── src/
│   ├── server.ts                # Entry point: bootstraps Express, connects DB, starts listening
│   ├── app.ts                   # Express app factory: mounts middleware and routers
│   ├── config/
│   │   └── env.ts               # Zod-validated environment variable loader
│   ├── routes/
│   │   ├── index.ts             # Aggregates all route modules under /api
│   │   ├── auth.routes.ts       # POST /auth/login, GET /auth/me
│   │   ├── user.routes.ts       # GET /users, GET /users/:id, PATCH /users/:id
│   │   └── expense.routes.ts    # CRUD + workflow + history endpoints
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── user.controller.ts
│   │   └── expense.controller.ts
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── user.service.ts
│   │   ├── expense.service.ts
│   │   └── workflow.service.ts  # Deterministic state-machine logic
│   ├── middleware/
│   │   ├── authenticate.ts      # JWT verification; attaches user to req
│   │   ├── authorize.ts         # Role-based access guard factory
│   │   ├── validate.ts          # Generic Zod validation middleware factory
│   │   ├── error-handler.ts     # Global error handler
│   │   └── request-id.ts        # Generates/propagates X-Request-Id
│   ├── schemas/
│   │   ├── auth.schema.ts       # Zod schemas for login request/response
│   │   ├── user.schema.ts       # Zod schemas for user payloads and query params
│   │   └── expense.schema.ts    # Zod schemas for expense payloads, filters, pagination
│   ├── errors/
│   │   └── app-error.ts         # Custom error classes (AppError, NotFoundError, etc.)
│   ├── events/
│   │   ├── emitter.ts           # Singleton typed EventEmitter for SSE
│   │   └── sse.handler.ts       # SSE connection handler (GET /api/events/stream)
│   ├── utils/
│   │   ├── password.ts          # bcrypt hash / compare helpers
│   │   ├── jwt.ts               # sign / verify token helpers
│   │   ├── pagination.ts        # Pagination helpers (offset, meta builder)
│   │   └── logger.ts            # Pino logger instance and child factory
│   └── types/
│       ├── express.d.ts         # Extend Express Request with `user` property
│       └── common.ts            # Shared TypeScript types and interfaces
├── tests/
│   ├── unit/
│   │   ├── services/
│   │   │   ├── auth.service.test.ts
│   │   │   ├── expense.service.test.ts
│   │   │   └── workflow.service.test.ts
│   │   └── middleware/
│   │       ├── authenticate.test.ts
│   │       └── authorize.test.ts
│   ├── integration/
│   │   ├── auth.test.ts
│   │   ├── expense.test.ts
│   │   └── workflow.test.ts
│   ├── helpers/
│   │   ├── setup.ts             # Test DB setup/teardown
│   │   └── factories.ts         # Test data factories
│   └── jest.config.ts
├── docs/
│   ├── PRD.md
│   ├── TECHNICAL_DESIGN.md
│   └── er-diagram.png
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── .eslintrc.json
├── .prettierrc
├── tsconfig.json
├── package.json
└── README.md
```

**Key design decisions:**

- **`prisma/`** lives at the project root so the Prisma CLI can resolve it without extra configuration.
- **`src/schemas/`** is separate from controllers so that validation schemas can be reused across middleware, services, and tests.
- **`src/errors/`** centralizes custom error classes; every layer throws these instead of raw strings or generic `Error` instances.
- **`src/events/`** isolates SSE infrastructure so it can be replaced with WebSocket or Socket.IO without touching business logic.
- **`tests/`** mirrors `src/` structure for discoverability; `helpers/` provides shared fixtures and DB lifecycle utilities.

---

## 4. Controller, Service & Persistence Responsibilities

### 4.1 Controller Layer (`src/controllers/`)

Controllers are thin. Their only responsibilities:

1. **Extract** validated input from `req.body`, `req.params`, `req.query` (already validated by the `validate` middleware).
2. **Delegate** to the appropriate service method.
3. **Format** the HTTP response — status code, JSON body, headers.
4. **Forward errors** to the next middleware via `next(error)`.

Controllers **must not** contain:
- Business rules or workflow logic.
- Direct Prisma queries.
- Cross-cutting concerns (logging, auth checks).

```typescript
// Example — expense.controller.ts
import { Request, Response, NextFunction } from "express";
import { ExpenseService } from "../services/expense.service";

export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const expense = await this.expenseService.create(req.user!.id, req.body);
      res.status(201).json({ success: true, data: expense });
    } catch (error) {
      next(error);
    }
  };
}
```

### 4.2 Service Layer (`src/services/`)

Services own all **business logic**. Responsibilities:

1. **Orchestrate** persistence calls and enforce business rules.
2. **Execute workflow transitions** — the `WorkflowService` implements the state machine; the `ExpenseService` delegates transition requests to it.
3. **Publish SSE events** when a workflow state change occurs.
4. **Throw domain errors** (`NotFoundError`, `ForbiddenError`, `ConflictError`) when invariants are violated.
5. **Wrap multi-step mutations in Prisma transactions** to guarantee atomicity (e.g., updating expense status + inserting a history record).

Services **must not** depend on Express types (`Request`, `Response`). They receive plain objects and return plain objects, keeping them testable without HTTP context.

```typescript
// Example — workflow.service.ts (state machine)
import { ExpenseStatus } from "@prisma/client";
import { ConflictError } from "../errors/app-error";

const TRANSITIONS: Record<ExpenseStatus, ExpenseStatus[]> = {
  [ExpenseStatus.DRAFT]:             [ExpenseStatus.SUBMITTED],
  [ExpenseStatus.SUBMITTED]:         [ExpenseStatus.PROCESSING],
  [ExpenseStatus.PROCESSING]:        [ExpenseStatus.APPROVAL_REQUIRED, ExpenseStatus.APPROVED, ExpenseStatus.FAILED],
  [ExpenseStatus.APPROVAL_REQUIRED]: [ExpenseStatus.APPROVED, ExpenseStatus.REJECTED],
  [ExpenseStatus.APPROVED]:          [ExpenseStatus.COMPLETED],
  [ExpenseStatus.REJECTED]:          [ExpenseStatus.DRAFT],
  [ExpenseStatus.COMPLETED]:         [],
  [ExpenseStatus.FAILED]:            [],
};

export function assertTransition(from: ExpenseStatus, to: ExpenseStatus): void {
  if (!TRANSITIONS[from].includes(to)) {
    throw new ConflictError(`Cannot transition from ${from} to ${to}`);
  }
}
```

### 4.3 Persistence Layer (Prisma)

Prisma acts as the **sole** database access mechanism. Responsibilities:

1. **Schema definition** — `prisma/schema.prisma` declares models, enums, relations, indexes, and unique constraints.
2. **Migrations** — `prisma migrate dev` generates SQL migration files; `prisma migrate deploy` applies them in CI/production.
3. **Seed data** — `prisma/seed.ts` inserts sample users (one User, one Admin) and expenses.
4. **Type generation** — `prisma generate` produces TypeScript types consumed by services.

**Guidelines:**
- Never import `PrismaClient` directly in controllers. Services receive a shared Prisma instance through constructor injection.
- Use `prisma.$transaction()` for operations that must be atomic.
- Define database indexes on columns used in filters/sorting: `expenses.status`, `expenses.department`, `expenses.employee_id`, `expenses.created_at`.

---

## 5. Authentication Architecture

### 5.1 Login Flow

```
Client                          Server
  │                               │
  │  POST /api/auth/login         │
  │  { email, password }          │
  │ ─────────────────────────────▶│
  │                               │  1. Validate input (Zod)
  │                               │  2. Find user by email
  │                               │  3. Compare bcrypt hash
  │                               │  4. Generate JWT (payload: { sub, role })
  │                               │  5. Return token + user profile
  │  { token, user }              │
  │ ◀─────────────────────────────│
  │                               │
  │  GET /api/auth/me             │
  │  Authorization: Bearer <jwt>  │
  │ ─────────────────────────────▶│
  │                               │  1. Verify JWT signature + expiry
  │                               │  2. Fetch user from DB
  │                               │  3. Return user profile
  │  { user }                     │
  │ ◀─────────────────────────────│
```

### 5.2 JWT Configuration

| Parameter | Value | Notes |
|---|---|---|
| Algorithm | HS256 | Symmetric; single-service deployment |
| Token expiry | 24 hours | Configurable via `JWT_EXPIRES_IN` env var |
| Payload claims | `sub` (user ID), `role`, `iat`, `exp` | Minimal claims to keep token compact |
| Secret | `JWT_SECRET` env var | Minimum 32 characters; never committed to source |

### 5.3 Password Hashing

- Hash algorithm: **bcrypt** with a cost factor of **10** salt rounds.
- Passwords are hashed during user creation and seed data generation.
- The `password_hash` column is **never** returned in any API response — Prisma `select` or `omit` explicitly excludes it.

### 5.4 Authentication Middleware (`src/middleware/authenticate.ts`)

```typescript
import { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../errors/app-error";
import { verifyToken } from "../utils/jwt";
import { prisma } from "../utils/prisma";

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Missing or malformed authorization header"));
  }

  try {
    const payload = verifyToken(header.slice(7));
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, role: true, status: true },
    });
    req.user = user;
    next();
  } catch {
    next(new UnauthorizedError("Invalid or expired token"));
  }
}
```

---

## 6. Authorization Strategy

### 6.1 Role-Based Access Control (RBAC)

Two roles as defined in the PRD:

| Role | Capabilities |
|---|---|
| `USER` | Create/view/edit/delete own expenses; submit expenses; view own history |
| `ADMIN` | All `USER` capabilities + view all expenses/users, approve/reject expenses, manage users, view statistics |

### 6.2 Authorization Middleware (`src/middleware/authorize.ts`)

A factory function that returns middleware checking the authenticated user's role:

```typescript
import { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import { ForbiddenError } from "../errors/app-error";

export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError("Insufficient permissions"));
    }
    next();
  };
}
```

### 6.3 Route-Level Application

```typescript
// expense.routes.ts
router.post("/:id/approve", authenticate, authorize(Role.ADMIN), expenseController.approve);
router.post("/:id/reject",  authenticate, authorize(Role.ADMIN), expenseController.reject);
```

### 6.4 Resource-Level Ownership Checks

Beyond role checks, services enforce ownership rules:

- A `USER` can only view, edit, or delete their **own** expenses.
- A `USER` can only submit their **own** Draft expenses.
- These checks happen in the service layer, not in middleware, because they require database lookups.

```typescript
// Inside expense.service.ts
if (user.role !== Role.ADMIN && expense.employee_id !== user.id) {
  throw new ForbiddenError("You can only access your own expenses");
}
```

---

## 7. Error-Handling Strategy

### 7.1 Custom Error Hierarchy

```
AppError (base)
├── BadRequestError     → 400
├── UnauthorizedError   → 401
├── ForbiddenError      → 403
├── NotFoundError       → 404
├── ConflictError       → 409
└── InternalServerError → 500
```

```typescript
// src/errors/app-error.ts
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Bad request", details?: unknown) {
    super(400, "BAD_REQUEST", message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(404, "NOT_FOUND", `${resource} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict") {
    super(409, "CONFLICT", message);
  }
}
```

### 7.2 Consistent Error Response Envelope

Every error response conforms to this structure:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [
      {
        "field": "amount",
        "message": "Amount must be greater than zero"
      }
    ]
  }
}
```

### 7.3 Global Error Handler (`src/middleware/error-handler.ts`)

```typescript
import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/app-error";
import { logger } from "../utils/logger";

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    logger.warn({ err, requestId: req.id }, err.message);
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details && { details: err.details }),
      },
    });
    return;
  }

  // Unexpected errors — log full stack, return generic 500
  logger.error({ err, requestId: req.id }, "Unhandled error");
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    },
  });
}
```

### 7.4 Success Response Envelope

For consistency, all successful responses follow:

```json
{
  "success": true,
  "data": { ... },
  "meta": {                  // present only on paginated list responses
    "page": 1,
    "pageSize": 10,
    "totalCount": 42,
    "totalPages": 5
  }
}
```

---

## 8. Input Validation Strategy

### 8.1 Zod as the Single Source of Truth

Every request body, query parameter set, and URL parameter is validated through a Zod schema **before** the controller runs. This ensures:

- Invalid data never reaches the service layer.
- TypeScript types are inferred directly from schemas — no manual interface duplication.
- Validation errors are transformed into the standard error envelope.

### 8.2 Validation Middleware Factory (`src/middleware/validate.ts`)

```typescript
import { Request, Response, NextFunction } from "express";
import { AnyZodObject, ZodError } from "zod";
import { BadRequestError } from "../errors/app-error";

interface ValidationSchemas {
  body?: AnyZodObject;
  query?: AnyZodObject;
  params?: AnyZodObject;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body)   req.body   = schemas.body.parse(req.body);
      if (schemas.query)  req.query  = schemas.query.parse(req.query) as Record<string, string>;
      if (schemas.params) req.params = schemas.params.parse(req.params);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.errors.map((e) => ({
          field: e.path.join("."),
          message: e.message,
        }));
        next(new BadRequestError("Validation failed", details));
        return;
      }
      next(err);
    }
  };
}
```

### 8.3 Example Schema (`src/schemas/expense.schema.ts`)

```typescript
import { z } from "zod";

export const createExpenseSchema = z.object({
  title:        z.string().min(1, "Title is required").max(255),
  department:   z.string().min(1, "Department is required"),
  category:     z.string().min(1, "Category is required"),
  amount:       z.number().positive("Amount must be greater than zero"),
  expense_date: z.string().datetime("Must be a valid ISO date"),
  description:  z.string().optional().default(""),
  priority:     z.enum(["LOW", "MEDIUM", "HIGH"]),
});

export const expenseListQuerySchema = z.object({
  page:      z.coerce.number().int().positive().default(1),
  pageSize:  z.coerce.number().int().positive().max(100).default(10),
  search:    z.string().optional(),
  status:    z.string().optional(),
  department:z.string().optional(),
  sortBy:    z.enum(["created_at", "amount", "title", "status"]).default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const rejectExpenseSchema = z.object({
  comments: z.string().min(1, "Rejection comment is required"),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type ExpenseListQuery   = z.infer<typeof expenseListQuerySchema>;
```

### 8.4 Route Wiring

```typescript
router.post(
  "/",
  authenticate,
  validate({ body: createExpenseSchema }),
  expenseController.create,
);

router.get(
  "/",
  authenticate,
  validate({ query: expenseListQuerySchema }),
  expenseController.list,
);
```

---

## 9. Logging Conventions

### 9.1 Logger Setup (`src/utils/logger.ts`)

```typescript
import pino from "pino";
import { env } from "../config/env";

export const logger = pino({
  level: env.LOG_LEVEL,
  transport: env.NODE_ENV === "development"
    ? { target: "pino-pretty", options: { colorize: true } }
    : undefined,
  redact: ["req.headers.authorization", "password", "password_hash"],
});
```

### 9.2 HTTP Request Logging

Use `pino-http` as Express middleware. Every request is logged with:

- Request ID (`X-Request-Id` header or auto-generated UUID)
- HTTP method and URL
- Response status code
- Response time in milliseconds

### 9.3 Logging Levels

| Level | Usage |
|---|---|
| `fatal` | Process cannot continue (uncaught exception, failed DB connection on startup) |
| `error` | Unexpected failures (unhandled errors caught by global handler) |
| `warn` | Known error paths (validation failures, auth failures, conflict errors) |
| `info` | Significant business events (user logged in, expense submitted, workflow transition) |
| `debug` | Diagnostic detail (SQL queries in development, service method entry/exit) |
| `trace` | Fine-grained debugging (full request/response bodies — development only) |

### 9.4 Structured Log Fields

All log entries include at minimum:

```json
{
  "level": 30,
  "time": 1700000000000,
  "requestId": "uuid-v4",
  "msg": "Expense submitted",
  "userId": 1,
  "expenseId": 42,
  "fromStatus": "DRAFT",
  "toStatus": "SUBMITTED"
}
```

### 9.5 Conventions

- **Never** log passwords, tokens, or password hashes (enforced by Pino's `redact` option).
- Use child loggers scoped to a request to automatically attach `requestId`.
- In production, output JSON only (no `pino-pretty`) for log aggregation tools.

---

## 10. Real-Time Communication Design

### 10.1 Protocol Choice: Server-Sent Events (SSE)

SSE is chosen over WebSocket/Socket.IO because:

- Communication is **unidirectional** (server → client) — the server pushes workflow status changes; the client does not send data back over this channel.
- SSE works over standard HTTP, requires no protocol upgrade, and is natively supported by all modern browsers via `EventSource`.
- Simpler infrastructure — no sticky sessions or special proxy configuration required.

### 10.2 SSE Endpoint

```
GET /api/events/stream
Authorization: Bearer <jwt>
Accept: text/event-stream
```

### 10.3 Event Emitter Singleton (`src/events/emitter.ts`)

```typescript
import { EventEmitter } from "events";

export interface ExpenseStatusEvent {
  expenseId: number;
  fromStatus: string;
  toStatus: string;
  performedBy: number;
  timestamp: string;
}

class SSEEventEmitter extends EventEmitter {}

export const sseEmitter = new SSEEventEmitter();
```

### 10.4 SSE Connection Handler (`src/events/sse.handler.ts`)

```typescript
import { Request, Response } from "express";
import { sseEmitter, ExpenseStatusEvent } from "./emitter";

export function sseHandler(req: Request, res: Response) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  // Send initial heartbeat
  res.write("event: connected\ndata: {}\n\n");

  const onStatusChange = (event: ExpenseStatusEvent) => {
    res.write(`event: expense_status_change\ndata: ${JSON.stringify(event)}\n\n`);
  };

  sseEmitter.on("expense:status_change", onStatusChange);

  // Periodic heartbeat to detect dropped connections
  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 30_000);

  req.on("close", () => {
    clearInterval(heartbeat);
    sseEmitter.off("expense:status_change", onStatusChange);
  });
}
```

### 10.5 Publishing Events from Services

When a workflow transition succeeds, the service emits:

```typescript
sseEmitter.emit("expense:status_change", {
  expenseId: expense.id,
  fromStatus: previousStatus,
  toStatus: newStatus,
  performedBy: userId,
  timestamp: new Date().toISOString(),
});
```

### 10.6 Client Integration

```typescript
const eventSource = new EventSource("/api/events/stream", {
  headers: { Authorization: `Bearer ${token}` },
});

eventSource.addEventListener("expense_status_change", (event) => {
  const data = JSON.parse(event.data);
  // Update local state / refetch expense list
});
```

> **Note:** Native `EventSource` does not support custom headers. The client must use a polyfill such as `eventsource` or `event-source-polyfill`, or pass the token as a query parameter (`?token=<jwt>`) with server-side extraction.

---

## 11. Environment Configuration

### 11.1 Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `test`, `production` |
| `PORT` | No | `3000` | Server listen port |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes | — | HMAC secret for JWT signing (min 32 chars) |
| `JWT_EXPIRES_IN` | No | `24h` | Token expiration duration |
| `BCRYPT_SALT_ROUNDS` | No | `10` | bcrypt cost factor |
| `LOG_LEVEL` | No | `info` | Pino log level |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Allowed CORS origin(s) |
| `AUTO_APPROVE_THRESHOLD` | No | `5000` | Amount below which expenses auto-approve (₹) |

### 11.2 Zod-Validated Config Loader (`src/config/env.ts`)

```typescript
import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  NODE_ENV:               z.enum(["development", "test", "production"]).default("development"),
  PORT:                   z.coerce.number().default(3000),
  DATABASE_URL:           z.string().url(),
  JWT_SECRET:             z.string().min(32),
  JWT_EXPIRES_IN:         z.string().default("24h"),
  BCRYPT_SALT_ROUNDS:     z.coerce.number().default(10),
  LOG_LEVEL:              z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  CORS_ORIGIN:            z.string().default("http://localhost:5173"),
  AUTO_APPROVE_THRESHOLD: z.coerce.number().default(5000),
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;
```

### 11.3 `.env.example`

```bash
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/expense_tracker?schema=public
JWT_SECRET=change-me-to-a-random-string-at-least-32-chars
JWT_EXPIRES_IN=24h
BCRYPT_SALT_ROUNDS=10
LOG_LEVEL=info
CORS_ORIGIN=http://localhost:5173
AUTO_APPROVE_THRESHOLD=5000
```

### 11.4 Rules

- `.env` is in `.gitignore` — never committed.
- `.env.example` is committed with placeholder values.
- Tests use a separate `DATABASE_URL` pointing to an isolated test database or use Prisma's in-memory testing utilities.

---

## 12. Testing Strategy

### 12.1 Test Pyramid

```
        ╱  E2E  ╲             Few — optional Playwright tests
       ╱─────────╲
      ╱Integration╲           HTTP-level tests via Supertest
     ╱─────────────╲
    ╱   Unit Tests   ╲        Service logic, middleware, utilities
   ╱───────────────────╲
```

### 12.2 Unit Tests

**What to test:**
- `WorkflowService` — every valid and invalid state transition.
- `ExpenseService` — business rules (auto-approval threshold, ownership checks).
- `AuthService` — password verification, token generation.
- `authenticate` middleware — valid token, expired token, missing header.
- `authorize` middleware — allowed role, disallowed role.
- `validate` middleware — valid input passes, invalid input returns structured errors.
- Utility functions — pagination calculation, password hashing.

**Mocking strategy:**
- Mock Prisma using `jest.mock()` or a lightweight mock library like `jest-mock-extended`.
- Mock `bcrypt.compare` and `jwt.verify` to avoid crypto overhead in unit tests.

### 12.3 Integration Tests

**What to test:**
- Full HTTP request → response cycle via Supertest against the Express app.
- Authentication endpoints: login success, login failure, /me with valid and invalid tokens.
- CRUD operations: create expense, list with filters/pagination/sorting, get by ID, update, delete.
- Workflow transitions: submit, approve, reject, invalid transitions return 409.
- Authorization: `USER` calling approve → 403; `ADMIN` can approve.
- Edge cases: duplicate submissions, non-existent resources → 404.

**Database strategy:**
- Use a dedicated test PostgreSQL database.
- Run migrations before the test suite.
- Use transactions that roll back after each test, or truncate tables between tests.
- Seed minimal data per test using factory functions.

### 12.4 Test Configuration

```typescript
// tests/jest.config.ts
export default {
  preset: "ts-jest",
  testEnvironment: "node",
  rootDir: "..",
  testMatch: ["<rootDir>/tests/**/*.test.ts"],
  setupFilesAfterSetup: ["<rootDir>/tests/helpers/setup.ts"],
  coverageDirectory: "<rootDir>/coverage",
  coverageThresholds: {
    global: { branches: 70, functions: 80, lines: 80, statements: 80 },
  },
};
```

### 12.5 Test Commands

| Command | Description |
|---|---|
| `npm test` | Run all tests |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run integration tests only |
| `npm run test:coverage` | Run all tests with coverage report |
| `npm run test:watch` | Run tests in watch mode during development |

### 12.6 Key Test Scenarios (from PRD Reviewer Script)

| # | Scenario | Type | Expected |
|---|---|---|---|
| 1 | Login as User with valid credentials | Integration | 200 + JWT |
| 2 | Create expense below ₹5,000 and submit | Integration | Auto-completes through workflow |
| 3 | Create expense ≥ ₹5,000 and submit | Integration | Stops at `APPROVAL_REQUIRED` |
| 4 | Admin approves pending expense | Integration | Transitions to `COMPLETED` |
| 5 | Admin rejects expense with comment | Integration | Transitions to `REJECTED`, comment in history |
| 6 | User calls approve endpoint | Integration | 403 Forbidden |
| 7 | Invalid workflow transition | Unit | `ConflictError` thrown |
| 8 | Search/filter/pagination | Integration | Correct subset and meta |
| 9 | Missing required fields on create | Integration | 400 with field-level errors |
| 10 | Expired/invalid JWT | Integration | 401 Unauthorized |

---

## 13. Docker Architecture

### 13.1 Services

| Service | Image | Port | Purpose |
|---|---|---|---|
| `api` | Custom (Dockerfile) | 3000:3000 | Express.js application |
| `db` | `postgres:16-alpine` | 5432:5432 | PostgreSQL database |

### 13.2 Dockerfile (Multi-Stage Build)

```dockerfile
# ---- Stage 1: Build ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Stage 2: Production ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
```

**Design decisions:**
- **Multi-stage build** keeps the production image small — no TypeScript source, dev dependencies, or build tools.
- **Alpine base** minimizes image size (~180 MB final vs ~1 GB with full Debian).
- **Migrations run on startup** (`prisma migrate deploy`) so the database schema is always current when the container starts.

### 13.3 Docker Compose (`docker-compose.yml`)

```yaml
version: "3.8"

services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: expense_tracker
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 3s
      retries: 5

  api:
    build:
      context: .
      dockerfile: Dockerfile
    restart: unless-stopped
    ports:
      - "3000:3000"
    depends_on:
      db:
        condition: service_healthy
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: postgresql://postgres:postgres@db:5432/expense_tracker?schema=public
      JWT_SECRET: ${JWT_SECRET:-change-me-to-a-random-string-at-least-32-chars}
      JWT_EXPIRES_IN: 24h
      LOG_LEVEL: info
      CORS_ORIGIN: http://localhost:5173
      AUTO_APPROVE_THRESHOLD: 5000

volumes:
  pgdata:
```

### 13.4 Usage Commands

| Command | Description |
|---|---|
| `docker compose up -d` | Start all services in background |
| `docker compose up --build` | Rebuild and start (after code changes) |
| `docker compose down` | Stop and remove containers |
| `docker compose down -v` | Stop, remove containers, and delete database volume |
| `docker compose logs -f api` | Tail API logs |
| `docker compose exec api npx prisma db seed` | Seed the database |

### 13.5 Network Topology

```
┌─────────────────────────────────┐
│       Docker Compose Network    │
│         (expense-net)           │
│                                 │
│  ┌──────────┐    ┌───────────┐  │
│  │   api    │───▶│    db     │  │
│  │ :3000    │    │  :5432    │  │
│  └────┬─────┘    └─────┬─────┘  │
│       │                │        │
└───────┼────────────────┼────────┘
        │                │
   host:3000        host:5432
        │          (dev only)
        ▼
   React Client
```

- The `api` service connects to `db` via Docker's internal DNS (`db:5432`).
- Port `5432` is exposed to the host only for development tooling (pgAdmin, DBeaver).
- In production, the database port exposure would be removed.

---

## Appendix: API Route Summary

| Area | Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|---|
| Auth | `POST` | `/api/auth/login` | No | — | Authenticate and receive JWT |
| Auth | `GET` | `/api/auth/me` | Yes | Any | Get current user profile |
| Users | `GET` | `/api/users` | Yes | Admin | List all users |
| Users | `GET` | `/api/users/:id` | Yes | Admin | Get user by ID |
| Users | `PATCH` | `/api/users/:id` | Yes | Admin | Update user |
| Expenses | `GET` | `/api/expenses` | Yes | Any | List expenses (filtered, paginated) |
| Expenses | `POST` | `/api/expenses` | Yes | Any | Create new expense (Draft) |
| Expenses | `GET` | `/api/expenses/:id` | Yes | Any | Get expense details |
| Expenses | `PATCH` | `/api/expenses/:id` | Yes | Any | Update expense (Draft only) |
| Expenses | `DELETE` | `/api/expenses/:id` | Yes | Any | Delete expense (Draft only) |
| Workflow | `POST` | `/api/expenses/:id/submit` | Yes | Any | Submit expense (Draft → Submitted) |
| Workflow | `POST` | `/api/expenses/:id/approve` | Yes | Admin | Approve expense |
| Workflow | `POST` | `/api/expenses/:id/reject` | Yes | Admin | Reject expense (comment required) |
| History | `GET` | `/api/expenses/:id/history` | Yes | Any | Get workflow history for expense |
| Events | `GET` | `/api/events/stream` | Yes | Any | SSE stream for real-time updates |
