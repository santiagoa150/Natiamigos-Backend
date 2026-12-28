/**
 * The key of the lock that keeps the rules between holders and dependents from being broken by two requests at once.
 * Those rules join data of three contexts: a dependent has no user (user context), and it takes part in a natillera
 * only together with its holder (natillera context). So whatever can break them holds this lock while it checks and
 * saves: changing the holder of a client and registering a dependent (client context), creating a natillera and adding
 * or removing a client of the active one (natillera context), and linking a user to a client (user context).
 *
 * It is one lock for every client: those changes are rare and quick, and one lock cannot deadlock with itself. It is
 * never taken while held, since each lock is held on a connection of its own.
 */
export function clientDependencyLockKey(): string {
    return 'client-dependency';
}
