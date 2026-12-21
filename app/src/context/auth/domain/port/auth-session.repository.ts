import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { AuthSession } from '../auth-session';

export const AUTH_SESSION_REPOSITORY = Symbol('AUTH_SESSION_REPOSITORY');

/**
 * AuthSessionRepository defines the persistence operations available for the sessions.
 */
export interface AuthSessionRepository {
    /**
     * Saves a session, inserting it or replacing the one with its identifier.
     * @param session - The session to save.
     */
    save(session: AuthSession): Promise<void>;

    /**
     * Finds a session by its identifier.
     * @param id - The identifier of the session.
     */
    findById(id: IdValueObject): Promise<AuthSession | null>;

    /**
     * Finds the session whose current refresh token, or the one it replaced last, has the given hash.
     * @param tokenHash - The hash of the refresh token.
     */
    findByTokenHash(tokenHash: string): Promise<AuthSession | null>;

    /**
     * Deletes the sessions that expired before a moment, revoked or not.
     * @param now - The moment.
     */
    deleteExpired(now: Date): Promise<void>;
}
