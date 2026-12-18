export const LOCK_REPOSITORY = Symbol('LOCK_REPOSITORY');

/**
 * LockRepository runs work that must not overlap with other work on the same key, even when that other work belongs to
 * another context and runs in another request (or another instance of the API). It is meant for the few rules that
 * span two contexts, which cannot share a database transaction.
 */
export interface LockRepository {
    /**
     * Runs the work holding the lock of the key: work on the same key waits until the lock is free.
     * @param key - What the work changes, e.g. "natillera-client:<natillera id>:<client id>".
     * @param work - The work to run.
     * @returns What the work returns. Errors thrown by the work are thrown as they are.
     * @throws Exception (409) if the lock could not be taken in time, because other work held it too long.
     */
    runExclusive<T>(key: string, work: () => Promise<T>): Promise<T>;
}
