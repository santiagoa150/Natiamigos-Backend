import type { ValueTransformer } from 'typeorm';

/**
 * NumericTransformer maps PostgreSQL `numeric` columns, which the driver returns as strings to keep their precision,
 * to JavaScript numbers. Use it only for values that fit a number without losing precision, such as percentages.
 */
export const NumericTransformer: ValueTransformer = {
    to: (value: number | null | undefined): number | null | undefined => value,
    from: (value: string | null): number | null => (value === null ? null : Number(value)),
};
