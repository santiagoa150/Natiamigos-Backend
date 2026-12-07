/**
 * SystemModuleErrorMessages contains the error messages used across the SystemModule domain.
 */
export const SystemModuleErrorMessages = {
    invalidName: (value: string): string =>
        `The module name "${value}" is not valid. It must be an English word in uppercase, e.g. "HOME" or "SAVINGS_GROUPS".`,
    invalidIcon: (value: string): string =>
        `The module icon "${value}" is not valid. It must be a kebab-case icon key, e.g. "home" or "piggy-bank".`,
    userNotFound: (): string => 'The authenticated user no longer exists.',
    moduleAccessDenied: (moduleName: string): string => `Your role does not have access to the ${moduleName} module.`,
};
