/**
 * RoleErrorMessages contains the error messages used across the Role domain.
 */
export const RoleErrorMessages = {
    invalidName: (value: string, validNames: string[]): string =>
        `The role "${value}" is not valid. It must be one of: ${validNames.join(', ')}.`,
};
