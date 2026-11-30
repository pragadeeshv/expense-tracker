# Expense Tracker — Frontend

React 19 + TypeScript + Vite SPA for the Expense Management & Approval platform.

## Prerequisites

- Node.js 20+
- Backend API running at `http://localhost:3000` (see `expense-tracker-api`)

## Setup

```bash
cp .env.example .env
npm install --legacy-peer-deps
npm run dev
```

App: [http://localhost:5173](http://localhost:5173)

### Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:3000/api` | REST + SSE base URL |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server (proxies `/api` to backend) |
| `npm run build` | Typecheck + production build |
| `npm run lint` | ESLint |
| `npm test` | Jest unit tests |
| `npm run test:coverage` | Tests with coverage thresholds |

## Demo credentials

- **Admin:** `admin@example.com` / `Admin@123`
- **Employee:** `john.doe@example.com` / `Employee@123`

## Architecture

- **State:** Redux Toolkit (`src/features/*/`)
- **API:** Axios (`src/services/apiClient.ts`)
- **Real-time:** SSE at `GET /events/stream?token=` (`src/hooks/useExpenseSSE.ts`)
- **UI:** MUI v9, React Router v7, React Hook Form + Zod

See `../docs/FRONTEND_IMPLEMENTATION_PLAN.md` for the phase-by-phase build plan.