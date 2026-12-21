/**
 * The key of the lock that refreshing and ending a session hold, so a refresh token is not rotated twice at once and a
 * logout is not undone by a refresh saved after it.
 * @param sessionId - The identifier of the session.
 */
export function authSessionLockKey(sessionId: string): string {
    return `auth-session:${sessionId}`;
}
