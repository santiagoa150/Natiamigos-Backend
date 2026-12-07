/**
 * ContributionErrorMessages contains the error messages used across the Contribution domain.
 */
export const ContributionErrorMessages = {
    invalidMonth: (value: unknown, months: number): string =>
        `The month "${String(value)}" is not valid. It must be a whole number from 1 (January) to ${months} ` +
        '(November): the months a natillera collects contributions.',
    invalidAmount: (value: unknown, max: number): string =>
        `The amount "${String(value)}" is not valid. It must be a whole amount of pesos from 1 to ${max}. ` +
        'To remove a contribution, delete it.',
    invalidClientId: (value: unknown): string => `The client "${String(value)}" is not valid.`,
    natilleraNotFound: (natilleraId: string): string => `The natillera "${natilleraId}" does not exist.`,
    clientNotInNatillera: (clientId: string, year: number): string =>
        `The client "${clientId}" does not take part in the natillera of ${year}.`,
    clientNotFound: (clientId: string): string => `The client "${clientId}" does not exist.`,
    userWithoutClient: (): string => 'Your user is not linked to a client yet.',
    noActiveNatillera: (): string => 'No natillera is active right now.',
};

/**
 * ContributionErrorCodes identify the errors a client application tells apart, to explain them to the user.
 */
export const ContributionErrorCodes = {
    /** The user is not linked to a client, so it has no contributions to see. */
    userWithoutClient: 'USER_WITHOUT_CLIENT',
    /** No natillera is active, so a client has no contributions to see. */
    noActiveNatillera: 'NO_ACTIVE_NATILLERA',
    /** The client does not take part in the natillera. */
    clientNotInNatillera: 'CLIENT_NOT_IN_NATILLERA',
};
