import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { RaffleApp } from '../raffle.app';
import { NatilleraHasOpenRaffleQuery } from './natillera-has-open-raffle.query';

/**
 * NatilleraHasOpenRaffleQueryHandler handles the NatilleraHasOpenRaffleQuery, delegating to the RaffleApp.
 */
@QueryHandler(NatilleraHasOpenRaffleQuery)
export class NatilleraHasOpenRaffleQueryHandler implements IQueryHandler<NatilleraHasOpenRaffleQuery> {
    /**
     * @param _raffleApp - The application service used to query raffles.
     */
    constructor(private readonly _raffleApp: RaffleApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the natillera.
     * @returns Whether the natillera has an open raffle.
     */
    public async execute(query: NatilleraHasOpenRaffleQuery): Promise<boolean> {
        return this._raffleApp.hasOpen(query.natilleraId);
    }
}
