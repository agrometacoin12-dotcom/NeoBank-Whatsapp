import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts'],
  // Redirect all prisma config imports to the mock so no real DB is needed
  moduleNameMapper: {
    '^.+/config/prisma$': '<rootDir>/src/__mocks__/prisma.ts',
  },
  // setupEnv must run BEFORE modules load so env.ts validation passes
  setupFiles: ['<rootDir>/src/__tests__/setupEnv.ts'],
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/jestSetup.ts'],
  clearMocks: false, // handled manually via mockReset in jestSetup
  collectCoverageFrom: ['src/**/*.ts', '!src/**/__tests__/**', '!src/**/__mocks__/**'],
  coverageDirectory: 'coverage',
};

export default config;
