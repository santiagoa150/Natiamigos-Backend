/**
 * SystemModuleErrorMessages contains the error messages used across the SystemModule domain.
 */
export const SystemModuleErrorMessages = {
    invalidName: (value: string): string =>
        `The module name "${value}" is not valid. It must be an English word in uppercase, e.g. "NATILLERA" or "SAVINGS".`,
    invalidIcon: (value: string): string =>
        `The module icon "${value}" is not valid. It must be a kebab-case icon key, e.g. "wallet" or "piggy-bank".`,
    userNotFound: (): string => 'The authenticated user no longer exists.',
    moduleAccessDenied: (moduleNames: readonly string[]): string =>
        moduleNames.length === 1
            ? `Your role does not have access to the ${moduleNames[0]} module.`
            : `Your role does not have access to any of these modules: ${moduleNames.join(', ')}.`,
};
