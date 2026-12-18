// @ts-check
const base = require('./test/jest.base.cjs');

/**
 * Unit tests: the `*.spec.ts` next to the code, with no database or network (`yarn test`, `yarn test:cov`).
 * The e2e tests have their own configuration: test/e2e/jest-e2e.config.cjs.
 * @type {import('jest').Config}
 */
module.exports = {
    ...base,
    roots: ['<rootDir>/app/src', '<rootDir>/lib/shared/src'],
    testMatch: ['**/*.spec.ts'],
    // What `yarn test:cov` measures and enforces. Left out: what has no logic of its own to test (Nest modules, TypeORM
    // entities, migrations, the bootstrap in main.ts, the TypeORM CLI data source and barrel files).
    collectCoverageFrom: [
        'app/src/**/*.ts',
        'lib/shared/src/**/*.ts',
        '!**/*.spec.ts',
        '!**/*.module.ts',
        '!**/*.entity.ts',
        '!**/index.ts',
        '!app/src/main.ts',
        '!app/src/database/**',
    ],
    coverageDirectory: '<rootDir>/coverage',
    coverageReporters: ['text-summary', 'text', 'lcov'],
    coverageThreshold: {
        global: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
};
