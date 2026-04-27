import path from 'path';

import type { Config } from 'jest';

const repoRoot = __dirname;

/** Aligned with current suite (core dominates combined coverage); raise as gaps close. */
const threshold = {
  branches: 60,
  functions: 77,
  lines: 87,
  statements: 84,
};

const config: Config = {
  collectCoverage: true,
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: threshold,
  },
  projects: [
    {
      displayName: 'core',
      preset: 'ts-jest',
      rootDir: path.join(repoRoot, 'packages/core'),
      testEnvironment: 'node',
      testMatch: ['<rootDir>/src/**/*.test.ts'],
      collectCoverageFrom: [
        'src/**/*.ts',
        '!src/**/*.test.ts',
        '!src/**/__tests__/**',
        '!src/test/**',
        '!src/help/commands/**',
        '!src/discovery/skill-discovery.ts',
        '!src/discovery/sources/pypi-source.ts',
        '!src/discovery/sources/anthropic-directory-source.ts',
      ],
      coverageDirectory: path.join(repoRoot, 'coverage', 'core'),
      coveragePathIgnorePatterns: [
        '/node_modules/',
        '/dist/',
        'src/test/',
        'skill-discovery\\.ts$',
      ],
      moduleNameMapper: {
        '^@skill-orchestrator/core$': '<rootDir>/src/index.ts',
        '^better-sqlite3$': '<rootDir>/src/test/better-sqlite3-jest-shim.ts',
      },
      transform: {
        '^.+\\.ts$': [
          'ts-jest',
          {
            isolatedModules: true,
            tsconfig: path.join(repoRoot, 'tsconfig.jest.json'),
          },
        ],
      },
    },
    {
      displayName: 'cli',
      preset: 'ts-jest',
      rootDir: path.join(repoRoot, 'packages/cli'),
      testEnvironment: 'node',
      testMatch: ['<rootDir>/src/**/*.test.ts'],
      collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts'],
      coverageDirectory: path.join(repoRoot, 'coverage', 'cli'),
      moduleNameMapper: {
        '^@skill-orchestrator/core$': '<rootDir>/../core/src/index.ts',
      },
      transform: {
        '^.+\\.ts$': [
          'ts-jest',
          {
            isolatedModules: true,
            tsconfig: path.join(repoRoot, 'tsconfig.jest.json'),
          },
        ],
      },
    },
  ],
};

export default config;
