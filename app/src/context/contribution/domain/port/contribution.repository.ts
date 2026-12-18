import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Contribution, ContributionSlot } from '../contribution';

export const CONTRIBUTION_REPOSITORY = Symbol('CONTRIBUTION_REPOSITORY');

/**
 * ContributionRepository defines the persistence operations available for the contributions.
 */
export interface ContributionRepository {
    /**
     * Saves the contribution of a client for a month. If the month already had one, its amount and who last changed it
     * are replaced, while who first recorded it and when are kept.
     * @param contribution - The contribution to save.
     * @returns The contribution as stored, with its whole audit.
     */
    save(contribution: Contribution): Promise<Contribution>;

    /**
     * Deletes the contribution of a client for a month, if it has one.
     * @param slot - The natillera, client and month.
     */
    delete(slot: ContributionSlot): Promise<void>;

    /**
     * Finds every contribution of a natillera.
     * @param natilleraId - The identifier of the natillera.
     */
    getByNatillera(natilleraId: IdValueObject): Promise<Contribution[]>;

    /**
     * Finds the contributions of a client to a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @returns The contributions, ordered by month.
     */
    getByClient(natilleraId: IdValueObject, clientId: IdValueObject): Promise<Contribution[]>;

    /**
     * Whether a client has contributed to a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     */
    existsForClient(natilleraId: IdValueObject, clientId: IdValueObject): Promise<boolean>;
}
