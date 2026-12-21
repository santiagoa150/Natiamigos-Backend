import { HttpStatus } from '@nestjs/common';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import type { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { anAuthSession, aUser, SESSION_LIFETIME, SESSION_STARTED_AT } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { GetUserByEmailQuery } from '../../user/app/query/get-user-by-email.query';
import { GetUserByIdQuery } from '../../user/app/query/get-user-by-id.query';
import type { AuthSession } from '../domain/auth-session';
import { ROTATION_GRACE_PERIOD } from '../domain/auth-session';
import { AuthErrorMessages } from '../domain/error/auth-error.constant';
import type { ApiKeyRepository } from '../domain/port/api-key.repository';
import type { AuthSessionRepository } from '../domain/port/auth-session.repository';
import type { TokenPayload, TokenRepository } from '../domain/port/token.repository';
import { ApiKeyApp } from './api-key.app';
import { authSessionLockKey } from './auth-session.lock';
import { LoginCommandHandler } from './command/login.command-handler';
import { LoginCommand } from './command/login.command';
import { LogoutCommandHandler } from './command/logout.command-handler';
import { LogoutCommand } from './command/logout.command';
import { RefreshTokenCommandHandler } from './command/refresh-token.command-handler';
import { RefreshTokenCommand } from './command/refresh-token.command';
import { ValidateAccessTokenCommandHandler } from './command/validate-access-token.command-handler';
import { ValidateAccessTokenCommand } from './command/validate-access-token.command';
import { ValidateApiKeyCommandHandler } from './command/validate-api-key.command-handler';
import { ValidateApiKeyCommand } from './command/validate-api-key.command';
import { LoginApp } from './login.app';
import { SessionApp } from './session.app';

const PAYLOAD = { sub: 'user-1', email: 'ana@natiamigos.test', sid: 'session-1' };

/** A moment a given number of milliseconds after the sessions of the builders started. */
const after = (ms: number) => new Date(SESSION_STARTED_AT.getTime() + ms);

describe('auth apps', () => {
    let bus: FakeBus;
    let tokens: Mocked<TokenRepository>;
    let sessions: Mocked<AuthSessionRepository>;
    let lock: Mocked<LockRepository>;
    let sessionApp: SessionApp;
    let stored: AuthSession | null;
    let refreshTokens: number;

    beforeEach(() => {
        jest.useFakeTimers({ now: after(60_000) });
        bus = fakeBus()
            .on(GetUserByEmailQuery, () => aUser())
            .on(GetUserByIdQuery, () => aUser());
        // The session of the builders holds refresh-1, so the tokens generated in a test start at refresh-2.
        refreshTokens = 1;
        tokens = mockOf<TokenRepository>(
            'generateAccessToken',
            'verifyAccessToken',
            'generateRefreshToken',
            'hashRefreshToken',
            'sessionLifetime',
        );
        tokens.generateAccessToken.mockImplementation((payload: TokenPayload) =>
            Promise.resolve(`access-for-${payload.sid}`),
        );
        tokens.verifyAccessToken.mockResolvedValue(PAYLOAD);
        tokens.generateRefreshToken.mockImplementation(() => `refresh-${++refreshTokens}`);
        tokens.hashRefreshToken.mockImplementation((token: string) => token.replace('refresh', 'hash'));
        tokens.sessionLifetime.mockReturnValue(SESSION_LIFETIME);
        stored = anAuthSession();
        sessions = mockOf<AuthSessionRepository>('save', 'findById', 'findByTokenHash', 'deleteExpired');
        sessions.findById.mockImplementation(() => Promise.resolve(stored));
        sessions.findByTokenHash.mockImplementation((hash: string) =>
            Promise.resolve(stored && stored.useOf(hash) !== 'REJECTED' ? stored : null),
        );
        lock = mockOf<LockRepository>('runExclusive');
        lock.runExclusive.mockImplementation((_key: string, work: () => Promise<unknown>) => work());
        sessionApp = new SessionApp(bus as never, sessions, tokens, lock);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('LoginApp', () => {
        let crypto: Mocked<CryptoRepository>;
        const login = () => new LoginApp(bus as never, crypto, sessionApp).login('ana@natiamigos.test', 'pass', true);

        beforeEach(() => {
            crypto = mockOf<CryptoRepository>('hash', 'compare');
            crypto.compare.mockResolvedValue(true);
        });

        it('starts a session for an active user with the right password', async () => {
            const session = await login();

            expect(crypto.compare).toHaveBeenCalledWith('pass', 'hashed-password');
            expect(session).toEqual({
                accessToken: expect.stringMatching(/^access-for-/) as unknown,
                refreshToken: 'refresh-2',
                persistent: true,
                expiresAt: new Date(Date.now() + SESSION_LIFETIME),
            });
        });

        it.each<[string, () => void]>([
            ['the email is unknown', () => bus.on(GetUserByEmailQuery, () => null)],
            ['the password is wrong', () => crypto.compare.mockResolvedValue(false)],
        ])('answers the same 401 when %s', async (_case, arrange) => {
            arrange();

            const error = await exceptionOf(login);

            expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
            expect(error.message).toBe(AuthErrorMessages.invalidCredentials());
            expect(sessions.save).not.toHaveBeenCalled();
        });

        it('forbids an inactive user', async () => {
            bus.on(GetUserByEmailQuery, () => aUser({ status: 'INACTIVE' }));

            expect((await exceptionOf(login)).getStatus()).toBe(HttpStatus.FORBIDDEN);
        });
    });

    describe('SessionApp', () => {
        describe('start', () => {
            it('saves a session with the hash of its refresh token, after deleting the expired ones', async () => {
                const issued = await sessionApp.start('user-1', 'ana@natiamigos.test', false);

                expect(sessions.deleteExpired).toHaveBeenCalledWith(new Date());
                const [session] = sessions.save.mock.calls[0] as [AuthSession];
                expect(session.userId.toString()).toBe('user-1');
                expect(session.tokenHash.toString()).toBe('hash-2');
                expect(session.persistent.toBoolean()).toBe(false);
                expect(tokens.generateAccessToken).toHaveBeenCalledWith({
                    sub: 'user-1',
                    email: 'ana@natiamigos.test',
                    sid: session.id.toString(),
                });
                expect(issued).toEqual(expect.objectContaining({ refreshToken: 'refresh-2', persistent: false }));
            });
        });

        describe('refresh', () => {
            it('replaces the refresh token holding the lock of the session, keeping when it expires', async () => {
                lock.runExclusive.mockImplementation(async (_key: string, work: () => Promise<unknown>) => {
                    expect(sessions.save).not.toHaveBeenCalled();
                    return work();
                });

                const issued = await sessionApp.refresh('refresh-1');

                expect(lock.runExclusive).toHaveBeenCalledWith(authSessionLockKey('session-1'), expect.any(Function));
                expect(issued).toEqual({
                    accessToken: 'access-for-session-1',
                    refreshToken: 'refresh-2',
                    persistent: false,
                    expiresAt: after(SESSION_LIFETIME),
                });
                expect(stored?.tokenHash.toString()).toBe('hash-2');
                expect(stored?.previousTokenHash?.toString()).toBe('hash-1');
                expect(sessions.save).toHaveBeenCalledWith(stored);
            });

            it('accepts the replaced token within the grace period, without replacing it again', async () => {
                await sessionApp.refresh('refresh-1');
                sessions.save.mockClear();
                jest.advanceTimersByTime(ROTATION_GRACE_PERIOD);

                const issued = await sessionApp.refresh('refresh-1');

                expect(issued.refreshToken).toBeNull();
                expect(issued.accessToken).toBe('access-for-session-1');
                expect(sessions.save).not.toHaveBeenCalled();
            });

            it('revokes the session when the replaced token is used after the grace period', async () => {
                await sessionApp.refresh('refresh-1');
                jest.advanceTimersByTime(ROTATION_GRACE_PERIOD + 1);

                const error = await exceptionOf(() => sessionApp.refresh('refresh-1'));

                expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
                expect(error.message).toBe(AuthErrorMessages.invalidRefreshToken());
                expect(stored?.revokedAt).not.toBeNull();
                expect((await exceptionOf(() => sessionApp.refresh('refresh-2'))).getStatus()).toBe(
                    HttpStatus.UNAUTHORIZED,
                );
            });

            it('rejects an unknown refresh token without taking any lock', async () => {
                stored = null;

                expect((await exceptionOf(() => sessionApp.refresh('refresh-9'))).getStatus()).toBe(
                    HttpStatus.UNAUTHORIZED,
                );
                expect(lock.runExclusive).not.toHaveBeenCalled();
            });

            it('rejects the token of a session that ended while it waited for the lock', async () => {
                lock.runExclusive.mockImplementation(async (_key: string, work: () => Promise<unknown>) => {
                    stored?.revoke();
                    return work();
                });

                expect((await exceptionOf(() => sessionApp.refresh('refresh-1'))).getStatus()).toBe(
                    HttpStatus.UNAUTHORIZED,
                );
                expect(sessions.save).not.toHaveBeenCalled();
            });

            it('uses the session it found when it was deleted while it waited for the lock', async () => {
                sessions.findById.mockResolvedValue(null);

                await expect(sessionApp.refresh('refresh-1')).resolves.toEqual(
                    expect.objectContaining({ refreshToken: 'refresh-2' }),
                );
            });

            it.each([null, aUser({ status: 'INACTIVE' })])(
                'revokes the session of a user that is gone or inactive (%#)',
                async (user) => {
                    bus.on(GetUserByIdQuery, () => user);

                    expect((await exceptionOf(() => sessionApp.refresh('refresh-1'))).getStatus()).toBe(
                        HttpStatus.UNAUTHORIZED,
                    );
                    expect(stored?.revokedAt).not.toBeNull();
                    expect(sessions.save).toHaveBeenCalledWith(stored);
                },
            );
        });

        describe('end', () => {
            it('revokes the session of the refresh token holding its lock', async () => {
                await sessionApp.end('refresh-1');

                expect(lock.runExclusive).toHaveBeenCalledWith(authSessionLockKey('session-1'), expect.any(Function));
                expect(stored?.revokedAt?.toDate()).toEqual(new Date());
                expect(sessions.save).toHaveBeenCalledWith(stored);
            });

            it('does nothing without a refresh token, or with one of no session', async () => {
                await sessionApp.end(null);
                stored = null;
                await sessionApp.end('refresh-9');

                expect(lock.runExclusive).not.toHaveBeenCalled();
            });

            it('does not save a session that had already ended', async () => {
                stored?.revoke(after(1));
                sessions.findByTokenHash.mockResolvedValue(stored);
                sessions.findById.mockResolvedValue(null);

                await sessionApp.end('refresh-1');

                expect(sessions.save).not.toHaveBeenCalled();
            });
        });

        describe('validate', () => {
            it('accepts an access token whose session is alive and whose user is active', async () => {
                await expect(sessionApp.validate('access')).resolves.toBe(PAYLOAD);
                expect((sessions.findById.mock.calls[0] as [IdValueObject])[0].toString()).toBe('session-1');
            });

            it.each<[string, () => void]>([
                ['has no session', () => tokens.verifyAccessToken.mockResolvedValue({ ...PAYLOAD, sid: '' })],
                ['has a session that does not exist', () => (stored = null)],
                ['has a session that ended', () => stored?.revoke()],
                ['has the session of another user', () => (stored = anAuthSession({ userId: 'user-2' }))],
                ['has an inactive user', () => bus.on(GetUserByIdQuery, () => aUser({ status: 'INACTIVE' }))],
            ])('rejects an access token that %s', async (_case, arrange) => {
                arrange();

                const error = await exceptionOf(() => sessionApp.validate('access'));

                expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
                expect(error.message).toBe(AuthErrorMessages.invalidAccessToken());
            });
        });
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
            'login',
            (app: never) => new LoginCommandHandler(app).execute(new LoginCommand('e', 'p', true)),
            ['e', 'p', true],
        ],
        [
            'RefreshToken',
            'refresh',
            (app: never) => new RefreshTokenCommandHandler(app).execute(new RefreshTokenCommand('r')),
            ['r'],
        ],
        ['Logout', 'end', (app: never) => new LogoutCommandHandler(app).execute(new LogoutCommand('r')), ['r']],
        [
            'ValidateAccessToken',
            'validate',
            (app: never) => new ValidateAccessTokenCommandHandler(app).execute(new ValidateAccessTokenCommand('a')),
            ['a'],
        ],
        [
            'ValidateApiKey',
            'validate',
            (app: never) => new ValidateApiKeyCommandHandler(app).execute(new ValidateApiKeyCommand('k')),
            ['k'],
        ],
    ])('%s delegates to its app', async (name, method, run, args) => {
        const app = { [method]: jest.fn().mockResolvedValue('result') };

        const result = await run(app as never);

        expect(result).toBe(name === 'Logout' ? undefined : 'result');
        expect(app[method]).toHaveBeenCalledWith(...args);
    });
});
