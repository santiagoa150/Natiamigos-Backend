/**
 * NatilleraErrorCodes contains the codes sent with the natillera errors the client must tell apart from others with the
 * same status code.
 */
export const NatilleraErrorCodes = {
    /** The client cannot leave the natillera because it already has contributions. */
    clientHasContributions: 'CLIENT_HAS_CONTRIBUTIONS',
    /** The natillera cannot be finished because one of its raffles is still in progress. */
    raffleInProgress: 'RAFFLE_IN_PROGRESS',
    /** A dependent takes part in a natillera only together with its holder, which is missing. */
    holderMissing: 'NATILLERA_HOLDER_MISSING',
    /** The client cannot leave the natillera while clients that depend on it take part in it. */
    clientHasDependents: 'NATILLERA_CLIENT_HAS_DEPENDENTS',
};

/**
 * NatilleraErrorMessages contains the error messages used across the Natillera domain.
 */
export const NatilleraErrorMessages = {
    invalidYear: (value: unknown, min: number, max: number): string =>
        `The year "${String(value)}" is not valid. It must be a whole number between ${min} and ${max}.`,
    invalidPercentage: (field: string, value: unknown): string =>
        `The ${field} "${String(value)}" is not valid. It must be a percentage between 0 and 100 with at most 2 decimals.`,
    invalidMoney: (field: string, value: unknown): string =>
        `The ${field} "${String(value)}" is not valid. It must be a whole amount of pesos, 0 or greater.`,
    invalidPenaltyFreeDays: (value: unknown, max: number): string =>
        `The penalty-free days "${String(value)}" are not valid. They must be a whole number between 0 and ${max}.`,
    invalidStatus: (value: unknown, validStatuses: string[]): string =>
        `The natillera status "${String(value)}" is not valid. It must be one of: ${validStatuses.join(', ')}.`,
    invalidClientLimit: (value: unknown, max: number): string =>
        `The client limit "${String(value)}" is not valid. It must be a whole number between 1 and ${max}.`,
    invalidTicketBooks: (value: unknown, max: number): string =>
        `The ticket books per raffle "${String(value)}" are not valid. They must be a whole number between 1 and ${max}.`,
    invalidTicketPrice: (value: unknown, max: number): string =>
        `The ticket price "${String(value)}" is not valid. It must be a whole amount of pesos between 1 and ${max}.`,
    invalidClientIds: (): string => 'The clients are not valid. They must be a list of client identifiers.',
    noClients: (): string => 'A natillera needs at least one client.',
    clientLimitExceeded: (count: number, limit: number): string =>
        `The natillera has ${count} clients, but its limit is ${limit}. Remove clients or raise the limit.`,
    clientsNotFound: (ids: readonly string[]): string => `These clients do not exist: ${ids.join(', ')}.`,
    yearAlreadyExists: (year: number): string => `The natillera of ${year} already exists.`,
    activeAlreadyExists: (year: number): string =>
        `The natillera of ${year} is still active. Finish it before starting another active natillera.`,
    notFound: (year: number): string => `The natillera of ${year} does not exist.`,
    notFoundById: (natilleraId: string): string => `The natillera "${natilleraId}" does not exist.`,
    alreadyFinished: (year: number): string => `The natillera of ${year} is already finished.`,
    raffleInProgress: (year: number): string =>
        `The natillera of ${year} has a raffle that is not finished, selecting numbers or in progress. Finish the ` +
        'raffle before finishing the natillera.',
    noActive: (): string => 'There is no active natillera to add the client to.',
    finishedClientsLocked: (year: number): string =>
        `The natillera of ${year} is finished, so its clients cannot change.`,
    clientAlreadyJoined: (clientId: string, year: number): string =>
        `The client "${clientId}" already takes part in the natillera of ${year}.`,
    clientNotJoined: (clientId: string, year: number): string =>
        `The client "${clientId}" does not take part in the natillera of ${year}.`,
    lastClient: (year: number): string =>
        `The natillera of ${year} needs at least one client, so its last client cannot be removed.`,
    clientLimitReached: (year: number, limit: number): string =>
        `The natillera of ${year} is full: it already has ${limit} clients, its limit.`,
    clientHasContributions: (clientId: string, year: number): string =>
        `The client "${clientId}" already has contributions in the natillera of ${year}, so it cannot be removed. ` +
        'Delete its contributions first.',
    holdersMissing: (dependents: readonly { clientId: string; holderId: string }[]): string =>
        'A dependent takes part in a natillera only together with its holder, and these holders are missing: ' +
        `${dependents.map(({ clientId, holderId }) => `"${holderId}" (holder of "${clientId}")`).join(', ')}.`,
    holderNotJoined: (clientId: string, holderId: string, year: number): string =>
        `The client "${clientId}" depends on "${holderId}", who does not take part in the natillera of ${year}. ` +
        'Add its holder first.',
    clientHasDependents: (clientId: string, dependentIds: readonly string[], year: number): string =>
        `The clients ${dependentIds.map((id) => `"${id}"`).join(', ')} depend on "${clientId}" and take part in the ` +
        `natillera of ${year}, so "${clientId}" cannot be removed from it. Remove its dependents first.`,
    finishedContributionsLocked: (year: number): string =>
        `The natillera of ${year} is finished, so its contributions cannot change.`,
};
