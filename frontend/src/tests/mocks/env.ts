// Jest stand-in for src/config/env.ts, which reads `import.meta.env` (Vite-only
// syntax that cannot run under Jest's CommonJS module system).
export const env = {
  apiBaseUrl: 'http://api.test/api',
} as const;
