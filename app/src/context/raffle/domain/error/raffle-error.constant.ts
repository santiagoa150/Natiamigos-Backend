/**
 * RaffleErrorCodes contains the codes sent with the raffle errors the client must tell apart from others with the same
 * status code.
 */
export const RaffleErrorCodes = {
    /** Another raffle is not finished yet (it selects numbers or is in progress), so a new one cannot start. */
    raffleInProgress: 'RAFFLE_IN_PROGRESS',
    /** The natillera is finished, so its raffles cannot change. */
    natilleraFinished: 'NATILLERA_FINISHED',
    /** The raffle is already finished. */
    raffleFinished: 'RAFFLE_FINISHED',
    /** The raffle still selects numbers, so it cannot be finished yet. */
    raffleSelectingNumbers: 'RAFFLE_SELECTING_NUMBERS',
    /** The raffle no longer selects numbers: its selection is already closed. */
    selectionClosed: 'RAFFLE_SELECTION_CLOSED',
    /** Some numbers of the raffle are not assigned to a client yet, so its selection cannot be closed. */
    numbersPending: 'RAFFLE_NUMBERS_PENDING',
};

/**
 * RaffleErrorMessages contains the error messages used across the Raffle domain.
 */
export const RaffleErrorMessages = {
    invalidDate: (field: string, value: unknown): string =>
        `The ${field} "${String(value)}" is not valid. It must be a calendar date in the YYYY-MM-DD format.`,
    drawBeforeStart: (startDate: string, drawDate: string): string =>
        `The draw date ${drawDate} is before the start date ${startDate}. The raffle is drawn on or after it starts.`,
    invalidStatus: (value: unknown, validStatuses: string[]): string =>
        `The raffle status "${String(value)}" is not valid. It must be one of: ${validStatuses.join(', ')}.`,
    invalidTicketBooks: (value: unknown, max: number): string =>
        `The ticket books "${String(value)}" are not valid. They must be a whole number between 1 and ${max}.`,
    invalidTicketPrice: (value: unknown, max: number): string =>
        `The ticket price "${String(value)}" is not valid. It must be a whole amount of pesos between 1 and ${max}.`,
    invalidProfit: (value: unknown, max: number): string =>
        `The profit "${String(value)}" is not valid. It must be a whole amount of pesos between 0 and ${max}, what ` +
        'the raffle collects.',
    invalidTicketsPerClient: (value: unknown): string =>
        `The tickets per client "${String(value)}" are not valid. They must be a whole number of at least 1.`,
    invalidParticipants: (): string =>
        'The participants of the raffle are not valid. Each client takes part once, with the tickets per client or ' +
        'one less.',
    noClients: (): string => 'The natillera has no clients, so there is no one to give the tickets to.',
    tooManyClients: (clients: number, tickets: number): string =>
        `The natillera has ${clients} clients but the raffle sells only ${tickets} tickets, so some clients would get ` +
        'none. Sell more ticket books.',
    invalidAssignedTickets: (value: unknown, tickets: number): string =>
        `The assigned tickets "${String(value)}" are not valid. They must be a whole number between 0 and ${tickets}.`,
    invalidShortClients: (): string =>
        'The clients with one ticket less are not valid. They must be a list of client identifiers, each once.',
    shortClientNotInNatillera: (clientId: string): string =>
        `The client "${clientId}" does not take part in the natillera, so it cannot have one ticket less.`,
    wrongShortClients: (expected: number, given: number, ticketsPerClient: number): string =>
        `The tickets do not split evenly: ${expected} clients get ${ticketsPerClient - 1} tickets instead of ` +
        `${ticketsPerClient}, but ${given} were chosen. Choose exactly ${expected}.`,
    natilleraNotFound: (natilleraId: string): string => `The natillera "${natilleraId}" does not exist.`,
    natilleraFinished: (year: number): string => `The natillera of ${year} is finished, so its raffles cannot change.`,
    raffleInProgress: (): string =>
        'There is already a raffle that is not finished, selecting numbers or in progress. Finish it before starting ' +
        'another raffle.',
    notFound: (raffleId: string): string => `The raffle "${raffleId}" does not exist in this natillera.`,
    alreadyFinished: (raffleId: string): string => `The raffle "${raffleId}" is already finished.`,
    stillSelectingNumbers: (raffleId: string): string =>
        `The raffle "${raffleId}" is still selecting numbers. Close its selection before finishing it.`,
    selectionClosed: (raffleId: string): string =>
        `The raffle "${raffleId}" no longer selects numbers: its selection is already closed.`,
    numbersPending: (raffleId: string, assigned: number, tickets: number): string =>
        `The raffle "${raffleId}" has ${tickets - assigned} of its ${tickets} numbers not assigned to a client yet. ` +
        'Assign every number before closing its selection.',
};
