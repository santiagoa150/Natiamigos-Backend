// @ts-check
const { resolve } = require('node:path');

/**
 * What the unit (jest.config.cjs) and e2e (test/e2e/jest-e2e.config.cjs) configurations share. The scripts run Node
 * with --experimental-vm-modules: NestJS 12 ships as ESM and the app is still CommonJS.
 * @type {import('jest').Config}
 */
module.exports = {
    rootDir: resolve(__dirname, '..'),
    moduleFileExtensions: ['ts', 'js', 'json'],
    testEnvironment: 'node',
    transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }] },
    moduleNameMapper: {
        '^@shared/(.*)$': '<rootDir>/lib/shared/src/$1',
        '^@test/(.*)$': '<rootDir>/test/$1',
    },
};
