import { IQuery } from '@nestjs/cqrs';

/**
 * NatilleraHasOpenRaffleQuery asks whether a natillera has an open raffle: one that selects numbers or is in progress.
 */
export class NatilleraHasOpenRaffleQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     */
    constructor(public readonly natilleraId: string) {}
}
