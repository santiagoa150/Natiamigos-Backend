// @ts-check
const base = require('../jest.base.cjs');

/**
 * E2E tests: the whole API over HTTP against a dedicated PostgreSQL database, which the global setup creates and
 * migrates and the global teardown drops (`yarn test:e2e`). See support/e2e-database.ts.
 * @type {import('jest').Config}
 */
module.exports = {
    ...base,
    roots: ['<rootDir>/test/e2e'],
    testMatch: ['**/*.e2e-spec.ts'],
    globalSetup: '<rootDir>/test/e2e/support/global-setup.ts',
    globalTeardown: '<rootDir>/test/e2e/support/global-teardown.ts',
    setupFiles: ['<rootDir>/test/e2e/support/e2e-env.setup.ts'],
    setupFilesAfterEnv: ['<rootDir>/test/e2e/support/e2e-timeout.setup.ts'],
};
