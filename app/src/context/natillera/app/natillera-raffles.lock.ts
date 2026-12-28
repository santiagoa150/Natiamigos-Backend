/**
 * The key of the lock that keeps a natillera from finishing while one of its raffles starts: finishing the natillera
 * (natillera context) and starting a raffle in it (raffle context) both hold it, so a natillera is never finished with a
 * raffle in progress.
 * @param natilleraId - The identifier of the natillera.
 */
export function natilleraRafflesLockKey(natilleraId: string): string {
    return `natillera-raffles:${natilleraId}`;
}
