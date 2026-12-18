/**
 * SharedErrorMessages contains generic error messages used across the application.
 */
export const SharedErrorMessages = {
    unexpectedDatabaseError: (): string => 'An unexpected error occurred while accessing the database.',
    lockTimeout: (): string => 'Another change to the same data is still in progress. Please try again in a moment.',
    invalidPage: (value: unknown): string =>
        `The page "${String(value)}" is not valid. It must be a whole number, 1 or greater.`,
    invalidPageSize: (value: unknown, max: number): string =>
        `The page size "${String(value)}" is not valid. It must be a whole number between 1 and ${max}.`,
};
