import { EnvSchema } from './env.schema';

const SECRET = 'x'.repeat(32);
const VALID = {
    APP_PORT: '4000',
    APP_GLOBAL_PREFIX: '/api',
    CORS_ORIGIN: 'http://localhost:4200',
    SWAGGER_TITLE: 'Natiamigos API',
    SWAGGER_PATH: '/doc',
    POSTGRES_URI: 'postgresql://user:pass@localhost:5432/db',
    POSTGRES_MIGRATIONS_RUN: 'true',
    CRYPTO_PEPPER: SECRET,
    API_KEY: SECRET,
    JWT_ACCESS_TOKEN_SECRET: SECRET,
    JWT_REFRESH_TOKEN_SECRET: SECRET,
    JWT_ACCESS_TOKEN_EXPIRATION: '15m',
    JWT_REFRESH_TOKEN_EXPIRATION: '7d',
    AUTH_COOKIE_SECURE: 'false',
};

describe('EnvSchema', () => {
    it('accepts a complete configuration, converting its types', () => {
        const result = EnvSchema.validate(VALID);
        const value = result.value as Record<string, unknown>;
        const error = result.error;

        expect(error).toBeUndefined();
        expect(value).toEqual(expect.objectContaining({ APP_PORT: 4000, POSTGRES_MIGRATIONS_RUN: true }));
    });

    it.each(Object.keys(VALID))('requires %s', (key) => {
        const config: Record<string, string> = { ...VALID };
        delete config[key];

        expect(EnvSchema.validate(config).error?.message).toContain(key);
    });

    it('turns Swagger off unless SWAGGER_ENABLED is set', () => {
        expect((EnvSchema.validate(VALID).value as Record<string, unknown>).SWAGGER_ENABLED).toBe(false);
        expect(
            (EnvSchema.validate({ ...VALID, SWAGGER_ENABLED: 'true' }).value as Record<string, unknown>)
                .SWAGGER_ENABLED,
        ).toBe(true);
        expect(EnvSchema.validate({ ...VALID, SWAGGER_ENABLED: 'maybe' }).error).toBeDefined();
    });

    it.each([
        ['a short secret', { API_KEY: 'short' }],
        ['a URI that is not PostgreSQL', { POSTGRES_URI: 'mysql://localhost/db' }],
        ['a port out of range', { APP_PORT: '70000' }],
    ])('rejects %s', (_case, change) => {
        expect(EnvSchema.validate({ ...VALID, ...change }).error).toBeDefined();
    });
});
