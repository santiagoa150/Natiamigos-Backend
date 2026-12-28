/**
 * UserErrorMessages contains the error messages used across the User domain.
 */
export const UserErrorMessages = {
    invalidEmail: (value: string): string => `The email "${value}" is not valid.`,
    invalidStatus: (value: string): string => `The user status "${value}" is not valid.`,
    invalidPassword: (): string =>
        'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.',
    emailAlreadyExists: (email: string): string => `A user with email "${email}" already exists.`,
    notFound: (userId: string): string => `The user "${userId}" does not exist.`,
    clientNotFound: (clientId: string): string => `The client "${clientId}" does not exist.`,
    userAlreadyLinked: (email: string): string =>
        `The user "${email}" is already linked to another client. Unlink it from that client first.`,
    clientAlreadyLinked: (clientId: string): string =>
        `The client "${clientId}" is already linked to another user. Unlink that user first.`,
    clientIsDependent: (clientId: string, holderId: string): string =>
        `The client "${clientId}" depends on "${holderId}", so it cannot be linked to a user: the user of its holder ` +
        'sees its contributions.',
    invalidSearch: (max: number): string => `The search text is too long. It must have at most ${max} characters.`,
};

/**
 * UserErrorCodes identify the errors a client application tells apart, to explain them to the user.
 */
export const UserErrorCodes = {
    /** The user is already linked to another client. */
    userAlreadyLinked: 'USER_ALREADY_LINKED',
    /** The client is already linked to another user. */
    clientAlreadyLinked: 'CLIENT_ALREADY_LINKED',
    /** The client depends on another one, so it cannot be linked to a user. */
    clientIsDependent: 'CLIENT_IS_DEPENDENT',
};
