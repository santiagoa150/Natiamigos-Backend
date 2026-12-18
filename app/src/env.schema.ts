import * as Joi from 'joi';

/**
 * Schema for validating the environment variables of the API; every variable is required but SWAGGER_ENABLED, which is
 * false unless set.
 */
export const EnvSchema = Joi.object({
    APP_PORT: Joi.number().port(),
    APP_GLOBAL_PREFIX: Joi.string(),
    CORS_ORIGIN: Joi.string(),
    SWAGGER_ENABLED: Joi.boolean().optional().default(false),
    SWAGGER_TITLE: Joi.string(),
    SWAGGER_PATH: Joi.string(),
    POSTGRES_URI: Joi.string().uri({ scheme: ['postgres', 'postgresql'] }),
    POSTGRES_MIGRATIONS_RUN: Joi.boolean(),
    CRYPTO_PEPPER: Joi.string().min(32),
    API_KEY: Joi.string().min(32),
    JWT_ACCESS_TOKEN_SECRET: Joi.string().min(32),
    JWT_REFRESH_TOKEN_SECRET: Joi.string().min(32),
    JWT_ACCESS_TOKEN_EXPIRATION: Joi.string(),
    JWT_REFRESH_TOKEN_EXPIRATION: Joi.string(),
    AUTH_COOKIE_SECURE: Joi.boolean(),
})
    .options({ presence: 'required' })
    .required();
