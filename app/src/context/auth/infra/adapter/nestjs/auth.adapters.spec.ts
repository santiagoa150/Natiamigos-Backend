import type { CommandBus } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { configWith, exceptionOf, fakeBus, httpContext } from '@test/support/unit';
import { ValidateAccessTokenCommand } from '../../../app/command/validate-access-token.command';
import { ValidateApiKeyCommand } from '../../../app/command/validate-api-key.command';
import { ApiKeyGuard } from './api-key.guard';
import { NestApiKeyRepository } from './api-key.repository';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthenticatedRequest } from './jwt-auth.guard';
import { NestJwtRepository } from './jwt.repository';
import { REFRESH_TOKEN_COOKIE, RefreshTokenCookie } from './refresh-token.cookie';

const PAYLOAD = { sub: 'user-1', email: 'ana@natiamigos.test' };
const CONFIG = {
    API_KEY: 'api-key-0123456789-0123456789-0123456789',
    JWT_ACCESS_TOKEN_SECRET: 'access-secret-0123456789-0123456789',
    JWT_REFRESH_TOKEN_SECRET: 'refresh-secret-0123456789-0123456789',
    JWT_ACCESS_TOKEN_EXPIRATION: '15m',
    JWT_REFRESH_TOKEN_EXPIRATION: '7d',
    APP_GLOBAL_PREFIX: '/api/',
    AUTH_COOKIE_SECURE: true,
};

describe('NestApiKeyRepository', () => {
    const repository = new NestApiKeyRepository(configWith(CONFIG));

    it('accepts only the configured API key', async () => {
        await expect(repository.isValid(CONFIG.API_KEY)).resolves.toBe(true);
        await expect(repository.isValid(`${CONFIG.API_KEY.slice(0, -1)}x`)).resolves.toBe(false);
        await expect(repository.isValid('short')).resolves.toBe(false);
    });
});

describe('NestJwtRepository', () => {
    const repository = new NestJwtRepository(new JwtService(), configWith(CONFIG));

    it('issues access and refresh tokens that only verify as what they are', async () => {
        const { accessToken, refreshToken } = await repository.generateTokens(PAYLOAD);

        await expect(repository.verifyAccessToken(accessToken)).resolves.toEqual(expect.objectContaining(PAYLOAD));
        await expect(repository.verifyRefreshToken(refreshToken)).resolves.toEqual(expect.objectContaining(PAYLOAD));
        expect((await exceptionOf(() => repository.verifyAccessToken(refreshToken))).getStatus()).toBe(
            HttpStatus.UNAUTHORIZED,
        );
        expect((await exceptionOf(() => repository.verifyRefreshToken(accessToken))).getStatus()).toBe(
            HttpStatus.UNAUTHORIZED,
        );
    });

    it('issues access tokens that expire with the configured lifetime', async () => {
        const token = await repository.generateAccessToken(PAYLOAD);
        const { exp, iat } = new JwtService().decode<{ exp: number; iat: number }>(token);

        expect(exp - iat).toBe(15 * 60);
    });
});

describe('JwtAuthGuard', () => {
    const commands = fakeBus<CommandBus>().on(ValidateAccessTokenCommand, () => PAYLOAD);
    const guard = new JwtAuthGuard(commands);

    it('puts the payload of a valid bearer token on the request', async () => {
        const request = { headers: { authorization: 'Bearer token-1' } } as AuthenticatedRequest;

        await expect(guard.canActivate(httpContext(request))).resolves.toBe(true);
        expect(request.user).toBe(PAYLOAD);
        expect(commands.sent(ValidateAccessTokenCommand)[0].accessToken).toBe('token-1');
    });

    it.each([undefined, 'Basic abc', 'Bearer', 'Bearer '])('rejects the authorization header %p', async (header) => {
        const request = { headers: { authorization: header } };

        expect((await exceptionOf(() => guard.canActivate(httpContext(request)))).getStatus()).toBe(
            HttpStatus.UNAUTHORIZED,
        );
    });
});

describe('ApiKeyGuard', () => {
    const commands = fakeBus<CommandBus>().on(ValidateApiKeyCommand, (command) => command.apiKey === 'good');
    const guard = new ApiKeyGuard(commands);

    it('lets in a request with a valid API key', async () => {
        await expect(guard.canActivate(httpContext({ headers: { 'x-api-key': 'good' } }))).resolves.toBe(true);
    });

    it.each([undefined, 'bad', ['good', 'good']])('rejects the API key header %p', async (header) => {
        expect(
            (await exceptionOf(() => guard.canActivate(httpContext({ headers: { 'x-api-key': header } })))).getStatus(),
        ).toBe(HttpStatus.UNAUTHORIZED);
    });
});

describe('RefreshTokenCookie', () => {
    const cookie = new RefreshTokenCookie(configWith(CONFIG));
    const options = { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/auth' };

    it('writes a session cookie, only sent to the auth endpoints', () => {
        const response = { cookie: jest.fn() };

        cookie.write(response as unknown as Response, 'refresh', false);

        expect(response.cookie).toHaveBeenCalledWith(REFRESH_TOKEN_COOKIE, 'refresh', {
            ...options,
            maxAge: undefined,
        });
    });

    it('writes a cookie that lasts as long as the refresh token when the user wants to be remembered', () => {
        const response = { cookie: jest.fn() };

        cookie.write(response as unknown as Response, 'refresh', true);

        expect(response.cookie).toHaveBeenCalledWith(REFRESH_TOKEN_COOKIE, 'refresh', {
            ...options,
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
    });

    it('reads the cookie, or null without it', () => {
        expect(cookie.read({ cookies: { [REFRESH_TOKEN_COOKIE]: 'refresh' } } as unknown as Request)).toBe('refresh');
        expect(cookie.read({ cookies: {} } as unknown as Request)).toBeNull();
        expect(cookie.read({} as Request)).toBeNull();
    });

    it('clears the cookie', () => {
        const response = { clearCookie: jest.fn() };

        cookie.clear(response as unknown as Response);

        expect(response.clearCookie).toHaveBeenCalledWith(REFRESH_TOKEN_COOKIE, options);
    });

    it('works without a global prefix', () => {
        const response = { clearCookie: jest.fn() };

        new RefreshTokenCookie(configWith({})).clear(response as unknown as Response);

        expect(response.clearCookie).toHaveBeenCalledWith(
            REFRESH_TOKEN_COOKIE,
            expect.objectContaining({ path: '/auth' }),
        );
    });
});
