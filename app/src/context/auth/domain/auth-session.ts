import { BooleanValueObject } from '@shared/domain/value-object/boolean.value-object';
import { DateValueObject } from '@shared/domain/value-object/date.value-object';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';

/**
 * How long, in milliseconds, the refresh token a session replaced is still accepted. Two tabs share the cookie: when
 * both refresh at once, the second one sends the token the first one has just replaced.
 */
export const ROTATION_GRACE_PERIOD = 30_000;

/**
 * What presenting a refresh token to its session means:
 * - CURRENT: it is the session's token, which is rotated.
 * - GRACE: it is the token the session has just replaced, within ROTATION_GRACE_PERIOD; it is accepted but not rotated.
 * - REUSED: it is the token the session replaced, after the grace period: someone kept a copy, so the session ends.
 * - REJECTED: the session has ended or expired, or the token is not one of it.
 */
export type RefreshTokenUse = 'CURRENT' | 'GRACE' | 'REUSED' | 'REJECTED';

/**
 * AuthSession is a login of a user: it lives from the login until it expires, a fixed time later, or it is revoked
 * (logout, or a refresh token used twice). Its refresh token is replaced on every refresh; only its hash is kept, with
 * the hash of the one it replaced. The user is referenced by its identifier, owned by the user context.
 */
export class AuthSession {
    /**
     * @param _id - The identifier of the session, carried by its access tokens.
     * @param _userId - The identifier of the user that logged in.
     * @param _tokenHash - The hash of its current refresh token.
     * @param _previousTokenHash - The hash of the refresh token it replaced last, if it was ever rotated.
     * @param _rotatedAt - When it replaced its refresh token last, if it was ever rotated.
     * @param _persistent - Whether the user asked to be remembered: its cookie survives browser restarts.
     * @param _createdAt - When the user logged in.
     * @param _expiresAt - When it ends, however much it is used.
     * @param _revokedAt - When it was revoked, if it was.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _userId: IdValueObject,
        private _tokenHash: StringValueObject,
        private _previousTokenHash: StringValueObject | null,
        private _rotatedAt: DateValueObject | null,
        private readonly _persistent: BooleanValueObject,
        private readonly _createdAt: DateValueObject,
        private readonly _expiresAt: DateValueObject,
        private _revokedAt: DateValueObject | null,
    ) {}

    /**
     * Creates an AuthSession instance from existing data.
     */
    public static create(
        id: string,
        userId: string,
        tokenHash: string,
        previousTokenHash: string | null,
        rotatedAt: Date | null,
        persistent: boolean,
        createdAt: Date,
        expiresAt: Date,
        revokedAt: Date | null,
    ): AuthSession {
        return new AuthSession(
            new IdValueObject(id),
            new IdValueObject(userId),
            StringValueObject.create(tokenHash),
            previousTokenHash === null ? null : StringValueObject.create(previousTokenHash),
            rotatedAt === null ? null : DateValueObject.create(rotatedAt),
            BooleanValueObject.create(persistent),
            DateValueObject.create(createdAt),
            DateValueObject.create(expiresAt),
            revokedAt === null ? null : DateValueObject.create(revokedAt),
        );
    }

    /**
     * Starts the session of a user that logs in.
     * @param userId - The identifier of the user.
     * @param tokenHash - The hash of its first refresh token.
     * @param persistent - Whether the user asked to be remembered.
     * @param lifetime - How long it lasts, in milliseconds, counted from now.
     * @param now - When the user logs in.
     */
    public static start(
        userId: string,
        tokenHash: string,
        persistent: boolean,
        lifetime: number,
        now = new Date(),
    ): AuthSession {
        return AuthSession.create(
            IdValueObject.generate().toString(),
            userId,
            tokenHash,
            null,
            null,
            persistent,
            now,
            new Date(now.getTime() + lifetime),
            null,
        );
    }

    /**
     * Whether the session can still be used: it was not revoked and has not expired.
     * @param now - The moment to check.
     */
    public isAlive(now = new Date()): boolean {
        return this._revokedAt === null && now.getTime() < this._expiresAt.toDate().getTime();
    }

    /**
     * Tells what presenting a refresh token to the session means.
     * @param tokenHash - The hash of the presented refresh token.
     * @param now - When it is presented.
     */
    public useOf(tokenHash: string, now = new Date()): RefreshTokenUse {
        if (!this.isAlive(now)) {
            return 'REJECTED';
        }
        if (tokenHash === this._tokenHash.toString()) {
            return 'CURRENT';
        }
        if (this._previousTokenHash !== null && tokenHash === this._previousTokenHash.toString()) {
            const sinceRotation = now.getTime() - (this._rotatedAt?.toDate().getTime() ?? 0);
            return sinceRotation <= ROTATION_GRACE_PERIOD ? 'GRACE' : 'REUSED';
        }
        return 'REJECTED';
    }

    /**
     * Replaces the refresh token of the session, remembering the replaced one.
     * @param tokenHash - The hash of the new refresh token.
     * @param now - When it is replaced.
     */
    public rotate(tokenHash: string, now = new Date()): void {
        this._previousTokenHash = this._tokenHash;
        this._tokenHash = StringValueObject.create(tokenHash);
        this._rotatedAt = DateValueObject.create(now);
    }

    /**
     * Ends the session, if it had not ended yet.
     * @param now - When it ends.
     */
    public revoke(now = new Date()): void {
        this._revokedAt ??= DateValueObject.create(now);
    }

    get id(): IdValueObject {
        return this._id;
    }

    get userId(): IdValueObject {
        return this._userId;
    }

    get tokenHash(): StringValueObject {
        return this._tokenHash;
    }

    get previousTokenHash(): StringValueObject | null {
        return this._previousTokenHash;
    }

    get rotatedAt(): DateValueObject | null {
        return this._rotatedAt;
    }

    get persistent(): BooleanValueObject {
        return this._persistent;
    }

    get createdAt(): DateValueObject {
        return this._createdAt;
    }

    get expiresAt(): DateValueObject {
        return this._expiresAt;
    }

    get revokedAt(): DateValueObject | null {
        return this._revokedAt;
    }
}
