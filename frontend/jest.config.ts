import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'jsdom',
  // Reset mock call history between tests (implementations are kept)
  clearMocks: true,
  transform: {
    '^.+\\.(t|j)sx?$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', tsx: true },
          transform: { react: { runtime: 'automatic' } },
        },
      },
    ],
  },
  roots: ['<rootDir>/src'],
  testMatch: [
    '**/__tests__/**/*.test.ts(x)?',
    '**/tests/**/*.test.ts(x)?',
    '**/*.test.ts',
    '**/*.test.tsx',
  ],
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.ts'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/main.tsx',
    '!src/vite-env.d.ts',
    '!src/**/*.d.ts',
    '!src/tests/**',
    // Vite-only module (import.meta.env); replaced by src/tests/mocks/env.ts under Jest
    '!src/config/env.ts',
  ],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      lines: 80,
      branches: 70,
      functions: 80,
      statements: 80,
    },
  },
  moduleNameMapper: {
    // config/env.ts uses Vite's `import.meta.env`, which Jest cannot load
    '^(\\.{1,2}/)+config/env$': '<rootDir>/src/tests/mocks/env.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

export default config;
