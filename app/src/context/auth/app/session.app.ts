import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { GetUserSummaryQuery } from '../../user/app/query/get-user-summary.query';
import type { UserSummary } from '../../user/app/query/get-user-summary.query';
import { AuthSession } from '../domain/auth-session';
import { AuthErrorMessages } from '../domain/error/auth-error.constant';
import { AUTH_SESSION_REPOSITORY } from '../domain/port/auth-session.repository';
import type { AuthSessionRepository } from '../domain/port/auth-session.repository';
import { TOKEN_REPOSITORY } from '../domain/port/token.repository';
import type { TokenPayload, TokenRepository } from '../domain/port/token.repository';
import { authSessionLockKey } from './auth-session.lock';

/**
 * IssuedSession is what a login or a refresh gives the client of a session.
 */
export interface IssuedSession {
    readonly accessToken: string;
    /** The new refresh token, for the cookie; null when the cookie already holds the current one and stays as it is. */
    readonly refreshToken: string | null;
    /** Whether the user asked to be remembered: the cookie then survives browser restarts. */
    readonly persistent: boolean;
    /** When the session ends, however much it is used. */
    readonly expiresAt: Date;
}

/**
 * SessionApp orchestrates the session use cases: starting one at login, refreshing its access token, ending it at
 * logout and validating the access tokens it issued.
 */
@Injectable()
export class SessionApp {
    private readonly _logger = new Logger(SessionApp.name);

    /**
     * @param _queryBus - The query bus used to look up the user in the User context.
     * @param _sessions - The repository used to persist the sessions.
     * @param _tokens - The repository used to issue and verify the tokens.
     * @param _lockRepository - Keeps two refreshes, or a refresh and a logout, of a session from running at once.
     */
    constructor(
        private readonly _queryBus: QueryBus,
        @Inject(AUTH_SESSION_REPOSITORY) private readonly _sessions: AuthSessionRepository,
        @Inject(TOKEN_REPOSITORY) private readonly _tokens: TokenRepository,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Starts a session for a user that proved who it is, deleting the sessions that already expired.
     * @param userId - The identifier of the user.
     * @param email - The email of the user, carried by its access tokens.
     * @param persistent - Whether the user asked to be remembered.
     */
    public async start(userId: string, email: string, persistent: boolean): Promise<IssuedSession> {
        const now = new Date();
        await this._sessions.deleteExpired(now);

        const refreshToken = this._tokens.generateRefreshToken();
        const session = AuthSession.start(
            userId,
            this._tokens.hashRefreshToken(refreshToken),
            persistent,
            this._tokens.sessionLifetime(),
            now,
        );
        await this._sessions.save(session);
        return this.issue(session, email, refreshToken);
    }

    /**
     * Issues a new access token from a refresh token, replacing the refresh token. The token the session has just
     * replaced is still accepted for ROTATION_GRACE_PERIOD, without replacing it again; after that, presenting it
     * means someone kept a copy, so the session is revoked. The user must still exist and be active.
     * @param refreshToken - The refresh token, from the cookie.
     * @throws Exception (401) if the refresh token is not valid, its session has ended or expired, or its user no
     * longer exists or is inactive.
     */
    public async refresh(refreshToken: string): Promise<IssuedSession> {
        const tokenHash = this._tokens.hashRefreshToken(refreshToken);
        const found = await this._sessions.findByTokenHash(tokenHash);
        if (!found) {
            throw this.invalidRefreshToken();
        }

        return this._lockRepository.runExclusive(authSessionLockKey(found.id.toString()), async () => {
            const now = new Date();
            const session = (await this._sessions.findById(found.id)) ?? found;
            const use = session.useOf(tokenHash, now);
            if (use === 'REUSED') {
                await this.revoke(session, now);
                this._logger.warn(
                    `Session ${session.id.toString()} of user ${session.userId.toString()} revoked: a replaced refresh ` +
                        'token was used again.',
                );
            }
            if (use === 'REUSED' || use === 'REJECTED') {
                throw this.invalidRefreshToken();
            }

            const user = await this.activeUser(session.userId.toString());
            if (!user) {
                await this.revoke(session, now);
                throw this.invalidRefreshToken();
            }
            if (use === 'GRACE') {
                return this.issue(session, user.email, null);
            }
            const newToken = this._tokens.generateRefreshToken();
            session.rotate(this._tokens.hashRefreshToken(newToken), now);
            await this._sessions.save(session);
            return this.issue(session, user.email, newToken);
        });
    }

    /**
     * Ends the session of a refresh token. Ending a session that does not exist or already ended changes nothing.
     * @param refreshToken - The refresh token, from the cookie, if there is one.
     */
    public async end(refreshToken: string | null): Promise<void> {
        if (!refreshToken) {
            return;
        }
        const found = await this._sessions.findByTokenHash(this._tokens.hashRefreshToken(refreshToken));
        if (!found) {
            return;
        }
        await this._lockRepository.runExclusive(authSessionLockKey(found.id.toString()), async () => {
            const session = (await this._sessions.findById(found.id)) ?? found;
            await this.revoke(session, new Date());
        });
    }

    /**
     * Validates an access token: its signature and expiration, and that its session is alive and its user active, so
     * a logout or deactivating a user takes effect at once.
     * @param accessToken - The access token to validate.
     * @returns The decoded token payload.
     * @throws Exception (401) if the token is not valid or has expired, its session has ended, or its user no longer
     * exists or is inactive.
     */
    public async validate(accessToken: string): Promise<TokenPayload> {
        const payload = await this._tokens.verifyAccessToken(accessToken);
        const session = payload.sid ? await this._sessions.findById(new IdValueObject(payload.sid)) : null;
        if (!session?.isAlive() || session.userId.toString() !== payload.sub || !(await this.activeUser(payload.sub))) {
            throw new Exception(AuthErrorMessages.invalidAccessToken(), HttpStatus.UNAUTHORIZED);
        }
        return payload;
    }

    private async issue(session: AuthSession, email: string, refreshToken: string | null): Promise<IssuedSession> {
        const accessToken = await this._tokens.generateAccessToken({
            sub: session.userId.toString(),
            email,
            sid: session.id.toString(),
        });
        return {
            accessToken,
            refreshToken,
            persistent: session.persistent.toBoolean(),
            expiresAt: session.expiresAt.toDate(),
        };
    }

    private async activeUser(userId: string): Promise<UserSummary | null> {
        const user = await this._queryBus.execute<GetUserSummaryQuery, UserSummary | null>(
            new GetUserSummaryQuery(userId),
        );
        return user?.active ? user : null;
    }

    private async revoke(session: AuthSession, now: Date): Promise<void> {
        if (session.revokedAt === null) {
            session.revoke(now);
            await this._sessions.save(session);
        }
    }

    private invalidRefreshToken(): Exception {
        return new Exception(AuthErrorMessages.invalidRefreshToken(), HttpStatus.UNAUTHORIZED);
    }
}
