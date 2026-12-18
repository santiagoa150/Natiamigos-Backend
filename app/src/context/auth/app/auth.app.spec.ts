import { HttpStatus } from '@nestjs/common';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { aUser } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { GetUserByEmailQuery } from '../../user/app/query/get-user-by-email.query';
import { GetUserByIdQuery } from '../../user/app/query/get-user-by-id.query';
import { AuthErrorMessages } from '../domain/error/auth-error.constant';
import type { ApiKeyRepository } from '../domain/port/api-key.repository';
import type { TokenRepository } from '../domain/port/token.repository';
import { AccessTokenApp } from './access-token.app';
import { ApiKeyApp } from './api-key.app';
import { LoginCommandHandler } from './command/login.command-handler';
import { LoginCommand } from './command/login.command';
import { RefreshTokenCommandHandler } from './command/refresh-token.command-handler';
import { RefreshTokenCommand } from './command/refresh-token.command';
import { ValidateAccessTokenCommandHandler } from './command/validate-access-token.command-handler';
import { ValidateAccessTokenCommand } from './command/validate-access-token.command';
import { ValidateApiKeyCommandHandler } from './command/validate-api-key.command-handler';
import { ValidateApiKeyCommand } from './command/validate-api-key.command';
import { LoginApp } from './login.app';
import { RefreshTokenApp } from './refresh-token.app';

const PAYLOAD = { sub: 'user-1', email: 'ana@natiamigos.test' };

describe('auth apps', () => {
    let bus: FakeBus;
    let tokens: Mocked<TokenRepository>;
    let crypto: Mocked<CryptoRepository>;

    beforeEach(() => {
        bus = fakeBus()
            .on(GetUserByEmailQuery, () => aUser())
            .on(GetUserByIdQuery, () => aUser());
        tokens = mockOf<TokenRepository>(
            'generateTokens',
            'generateAccessToken',
            'verifyRefreshToken',
            'verifyAccessToken',
        );
        tokens.generateTokens.mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
        tokens.generateAccessToken.mockResolvedValue('new-access');
        tokens.verifyRefreshToken.mockResolvedValue(PAYLOAD);
        crypto = mockOf<CryptoRepository>('hash', 'compare');
        crypto.compare.mockResolvedValue(true);
    });

    describe('LoginApp', () => {
        const login = (): Promise<unknown> =>
            new LoginApp(bus as never, crypto, tokens).login('ana@natiamigos.test', 'pass');

        it('issues tokens to an active user with the right password', async () => {
            await expect(login()).resolves.toEqual({ accessToken: 'access', refreshToken: 'refresh' });
            expect(crypto.compare).toHaveBeenCalledWith('pass', 'hashed-password');
            expect(tokens.generateTokens).toHaveBeenCalledWith(PAYLOAD);
        });

        it.each<[string, () => void]>([
            ['the email is unknown', () => bus.on(GetUserByEmailQuery, () => null)],
            ['the password is wrong', () => crypto.compare.mockResolvedValue(false)],
        ])('answers the same 401 when %s', async (_case, arrange) => {
            arrange();

            const error = await exceptionOf(login);

            expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
            expect(error.message).toBe(AuthErrorMessages.invalidCredentials());
        });

        it('forbids an inactive user', async () => {
            bus.on(GetUserByEmailQuery, () => aUser({ status: 'INACTIVE' }));

            expect((await exceptionOf(login)).getStatus()).toBe(HttpStatus.FORBIDDEN);
        });
    });

    describe('RefreshTokenApp', () => {
        const refresh = (): Promise<string> => new RefreshTokenApp(bus as never, tokens).refresh('refresh');

        it('issues a new access token to the active owner of the refresh token', async () => {
            await expect(refresh()).resolves.toBe('new-access');
            expect(bus.sent(GetUserByIdQuery)[0].id).toBe('user-1');
            expect(tokens.generateAccessToken).toHaveBeenCalledWith(PAYLOAD);
        });

        it.each([null, aUser({ status: 'INACTIVE' })])('rejects the refresh token of the user %#', async (user) => {
            bus.on(GetUserByIdQuery, () => user);

            expect((await exceptionOf(refresh)).getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        });
    });

    it('AccessTokenApp validates access tokens', async () => {
        tokens.verifyAccessToken.mockResolvedValue(PAYLOAD);

        await expect(new AccessTokenApp(tokens).validate('access')).resolves.toBe(PAYLOAD);
    });

    it('ApiKeyApp validates API keys', async () => {
        const apiKeys = mockOf<ApiKeyRepository>('isValid');
        apiKeys.isValid.mockResolvedValue(false);

        await expect(new ApiKeyApp(apiKeys).validate('key')).resolves.toBe(false);
    });
});

describe('auth handlers', () => {
    it.each([
        [
            'Login',
            LoginApp,
            'login',
            (app: never) => new LoginCommandHandler(app).execute(new LoginCommand('e', 'p')),
            ['e', 'p'],
        ],
        [
            'RefreshToken',
            RefreshTokenApp,
            'refresh',
            (app: never) => new RefreshTokenCommandHandler(app).execute(new RefreshTokenCommand('r')),
            ['r'],
        ],
        [
            'ValidateAccessToken',
            AccessTokenApp,
            'validate',
            (app: never) => new ValidateAccessTokenCommandHandler(app).execute(new ValidateAccessTokenCommand('a')),
            ['a'],
        ],
        [
            'ValidateApiKey',
            ApiKeyApp,
            'validate',
            (app: never) => new ValidateApiKeyCommandHandler(app).execute(new ValidateApiKeyCommand('k')),
            ['k'],
        ],
    ])('%s delegates to its app', async (_name, _app, method, run, args) => {
        const app = { [method]: jest.fn().mockResolvedValue('result') };

        await expect(run(app as never)).resolves.toBe('result');
        expect(app[method]).toHaveBeenCalledWith(...args);
    });
});
