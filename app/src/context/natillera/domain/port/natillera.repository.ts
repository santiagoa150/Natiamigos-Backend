import { Natillera } from '../natillera';
import { NatilleraYearValueObject } from '../value-object/natillera-year.value-object';

export const NATILLERA_REPOSITORY = Symbol('NATILLERA_REPOSITORY');

/**
 * NatilleraRepository defines the persistence operations available for the Natillera aggregate.
 */
export interface NatilleraRepository {
    /**
     * Persists a new natillera.
     * @param natillera - The natillera to persist.
     */
    create(natillera: Natillera): Promise<void>;

    /**
     * Persists the changes of an existing natillera.
     * @param natillera - The natillera to update.
     */
    update(natillera: Natillera): Promise<void>;

    /**
     * Finds the active natillera.
     * @returns The active natillera, or null if there is none.
     */
    getActive(): Promise<Natillera | null>;

    /**
     * Finds every natillera.
     * @returns The natilleras, from the most recent year to the oldest.
     */
    getAll(): Promise<Natillera[]>;

    /**
     * Finds the natillera of a year.
     * @param year - The year of the natillera.
     * @returns The matching natillera, or null if none was found.
     */
    getByYear(year: NatilleraYearValueObject): Promise<Natillera | null>;
}
