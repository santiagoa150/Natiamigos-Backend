import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { RaffleApp } from '../raffle.app';
import type { RaffleDetail } from '../raffle.app';
import { GetRaffleQuery } from './get-raffle.query';

/**
 * GetRaffleQueryHandler handles the GetRaffleQuery, delegating to the RaffleApp.
 */
@QueryHandler(GetRaffleQuery)
export class GetRaffleQueryHandler implements IQueryHandler<GetRaffleQuery> {
    /**
     * @param _raffleApp - The application service used to query raffles.
     */
    constructor(private readonly _raffleApp: RaffleApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the natillera and the raffle.
     * @returns The raffle with its participants, ordered by name.
     */
    public async execute(query: GetRaffleQuery): Promise<RaffleDetail> {
        return this._raffleApp.getDetail(query.natilleraId, query.raffleId);
    }
}
