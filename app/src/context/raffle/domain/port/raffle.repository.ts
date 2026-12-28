import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Raffle } from '../raffle';

export const RAFFLE_REPOSITORY = Symbol('RAFFLE_REPOSITORY');

/**
 * RaffleRepository is the port to persist and query raffles.
 */
export interface RaffleRepository {
    /**
     * Saves a raffle that has just started, with its participants, unless another raffle is already open.
     * @param raffle - The raffle, SELECTING_NUMBERS.
     * @returns Whether it was saved; false if another raffle is open.
     */
    create(raffle: Raffle): Promise<boolean>;

    /**
     * Saves that the selection of numbers of a raffle was closed, unless it was already closed or some of its numbers
     * are no longer assigned.
     * @param raffle - The raffle, IN_PROGRESS.
     * @returns Whether it was saved; false if it no longer selected numbers or not every number was assigned.
     */
    closeSelection(raffle: Raffle): Promise<boolean>;

    /**
     * Saves that a raffle was finished, with its profit, unless it was already finished.
     * @param raffle - The raffle, FINISHED.
     * @returns Whether it was saved; false if it was no longer in progress.
     */
    finish(raffle: Raffle): Promise<boolean>;

    /**
     * Finds a raffle by its identifier.
     * @param id - The identifier of the raffle.
     * @returns The raffle, or null if it does not exist.
     */
    getById(id: IdValueObject): Promise<Raffle | null>;

    /**
     * Finds the raffles of a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @returns Its raffles, from the latest to start to the earliest.
     */
    getByNatillera(natilleraId: IdValueObject): Promise<Raffle[]>;

    /**
     * Finds the open raffle, the one that is not finished, if any: there is at most one.
     * @returns The open raffle, or null if there is none.
     */
    getOpen(): Promise<Raffle | null>;

    /**
     * Whether a natillera has an open raffle, one that is not finished.
     * @param natilleraId - The identifier of the natillera.
     */
    existsOpen(natilleraId: IdValueObject): Promise<boolean>;
}
