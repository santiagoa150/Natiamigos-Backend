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
    yearAlreadyExists: (year: number): string => `The natillera of ${year} already exists.`,
    activeAlreadyExists: (year: number): string =>
        `The natillera of ${year} is still active. Finish it before starting another active natillera.`,
    notFound: (year: number): string => `The natillera of ${year} does not exist.`,
    alreadyFinished: (year: number): string => `The natillera of ${year} is already finished.`,
};
