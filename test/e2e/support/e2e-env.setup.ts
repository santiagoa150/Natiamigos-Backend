import { E2E_POSTGRES_URI } from './e2e-database';

/**
 * The configuration the API gets in the e2e tests. Environment variables take precedence over `app/src/.env`, so every
 * variable is set here and a developer's `.env` never leaks into the tests.
 */
Object.assign(process.env, {
    APP_PORT: '4000',
    APP_GLOBAL_PREFIX: '/api',
    CORS_ORIGIN: 'http://localhost:4200',
    SWAGGER_ENABLED: 'true',
    SWAGGER_TITLE: 'Natiamigos API',
    SWAGGER_PATH: '/doc',
    POSTGRES_URI: E2E_POSTGRES_URI,
    POSTGRES_MIGRATIONS_RUN: 'false',
    CRYPTO_PEPPER: 'e2e-pepper-0123456789-0123456789-0123456789',
    API_KEY: 'e2e-api-key-0123456789-0123456789-0123456789',
    JWT_ACCESS_TOKEN_SECRET: 'e2e-access-secret-0123456789-0123456789',
    JWT_REFRESH_TOKEN_SECRET: 'e2e-refresh-secret-0123456789-0123456789',
    JWT_ACCESS_TOKEN_EXPIRATION: '15m',
    JWT_REFRESH_TOKEN_EXPIRATION: '7d',
    AUTH_COOKIE_SECURE: 'false',
});
