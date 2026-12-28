/**
 * ClientErrorCodes contains the codes sent with the client errors the client application must tell apart from others
 * with the same status code.
 */
export const ClientErrorCodes = {
    /** The holder a client was asked to depend on does not exist. */
    holderNotFound: 'CLIENT_HOLDER_NOT_FOUND',
    /** A client cannot depend on itself. */
    selfHolder: 'CLIENT_SELF_HOLDER',
    /** The holder depends on another client, and dependents cannot have dependents. */
    holderIsDependent: 'CLIENT_HOLDER_IS_DEPENDENT',
    /** The client has dependents, so it cannot depend on another client. */
    hasDependents: 'CLIENT_HAS_DEPENDENTS',
    /** The client is linked to a user, so it cannot depend on another client. */
    linkedToUser: 'CLIENT_LINKED_TO_USER',
    /** The client takes part in natilleras its holder does not take part in. */
    holderNotInNatilleras: 'CLIENT_HOLDER_NOT_IN_NATILLERAS',
};

/**
 * ClientErrorMessages contains the error messages used across the Client domain.
 */
export const ClientErrorMessages = {
    invalidName: (value: unknown, min: number, max: number): string =>
        `The client name "${String(value)}" is not valid. It must have between ${min} and ${max} characters.`,
    invalidPhone: (value: unknown): string =>
        `The phone number "${String(value)}" is not valid. It must have between 7 and 15 digits, optionally starting with +.`,
    invalidSearch: (max: number): string => `The search text is too long. It must have at most ${max} characters.`,
    invalidHolder: (value: unknown): string =>
        `The holder "${String(value)}" is not valid. It must be the identifier of a client, or null for none.`,
    notFound: (clientId: string): string => `The client "${clientId}" does not exist.`,
    holderNotFound: (holderId: string): string => `The holder "${holderId}" does not exist.`,
    selfHolder: (clientId: string): string => `The client "${clientId}" cannot depend on itself.`,
    holderIsDependent: (holderId: string): string =>
        `The client "${holderId}" depends on another client, so no client can depend on it.`,
    hasDependents: (clientId: string): string =>
        `The client "${clientId}" has dependents, so it cannot depend on another client. Remove its dependents first.`,
    linkedToUser: (clientId: string): string =>
        `The client "${clientId}" is linked to a user, so it cannot depend on another client. Unlink its user first.`,
    holderNotInNatilleras: (clientId: string, holderId: string, years: readonly number[]): string =>
        `The client "${clientId}" takes part in the natilleras of ${years.join(', ')}, but its holder "${holderId}" ` +
        'does not. A dependent takes part in a natillera only together with its holder.',
    registeredWithoutNatillera: (clientId: string, reason: string): string =>
        `The client "${clientId}" was registered, but it could not join the active natillera: ${reason}`,
    natilleraNotFound: (natilleraId: string): string => `The natillera "${natilleraId}" does not exist.`,
};
