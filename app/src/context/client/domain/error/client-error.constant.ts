/**
 * ClientErrorMessages contains the error messages used across the Client domain.
 */
export const ClientErrorMessages = {
    invalidName: (value: unknown, min: number, max: number): string =>
        `The client name "${String(value)}" is not valid. It must have between ${min} and ${max} characters.`,
    invalidPhone: (value: unknown): string =>
        `The phone number "${String(value)}" is not valid. It must have between 7 and 15 digits, optionally starting with +.`,
    invalidSearch: (max: number): string => `The search text is too long. It must have at most ${max} characters.`,
    notFound: (clientId: string): string => `The client "${clientId}" does not exist.`,
    registeredWithoutNatillera: (clientId: string, reason: string): string =>
        `The client "${clientId}" was registered, but it could not join the active natillera: ${reason}`,
    natilleraNotFound: (natilleraId: string): string => `The natillera "${natilleraId}" does not exist.`,
};
