import { IdValueObject } from '@shared/domain/value-object/id.value-object';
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
     * Persists a client that has just joined a natillera. It must refuse the client if, meanwhile, the natillera
     * reached its client limit, so two clients joining at once cannot go past it.
     * @param natillera - The natillera the client joined.
     * @param clientId - The identifier of the client.
     * @throws Exception (409) if the natillera is already full.
     */
    addClient(natillera: Natillera, clientId: IdValueObject): Promise<void>;

    /**
     * Persists a client that has just left a natillera. It must refuse it if, meanwhile, it became the natillera's
     * last client, so two clients leaving at once cannot leave it empty.
     * @param natillera - The natillera the client left.
     * @param clientId - The identifier of the client.
     * @throws Exception (409) if the client is the natillera's last one.
     */
    removeClient(natillera: Natillera, clientId: IdValueObject): Promise<void>;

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
     * Finds a natillera by its identifier.
     * @param id - The identifier of the natillera.
     * @returns The matching natillera, or null if none was found.
     */
    getById(id: IdValueObject): Promise<Natillera | null>;

    /**
     * Finds the natillera of a year.
     * @param year - The year of the natillera.
     * @returns The matching natillera, or null if none was found.
     */
    getByYear(year: NatilleraYearValueObject): Promise<Natillera | null>;
}
