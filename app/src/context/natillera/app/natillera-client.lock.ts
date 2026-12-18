/**
 * The key of the lock that keeps a client's membership in a natillera and its contributions to it from changing at the
 * same time: removing the client from the natillera (natillera context) and recording a contribution of it (contribution
 * context) both hold it, so a contribution is never recorded for a client that is being removed.
 * @param natilleraId - The identifier of the natillera.
 * @param clientId - The identifier of the client.
 */
export function natilleraClientLockKey(natilleraId: string, clientId: string): string {
    return `natillera-client:${natilleraId}:${clientId}`;
}
