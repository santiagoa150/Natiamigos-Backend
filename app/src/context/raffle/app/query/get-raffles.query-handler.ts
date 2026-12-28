import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Raffle } from '../../domain/raffle';
import { RaffleApp } from '../raffle.app';
import { GetRafflesQuery } from './get-raffles.query';

/**
 * GetRafflesQueryHandler handles the GetRafflesQuery, delegating to the RaffleApp.
 */
@QueryHandler(GetRafflesQuery)
export class GetRafflesQueryHandler implements IQueryHandler<GetRafflesQuery> {
    /**
     * @param _raffleApp - The application service used to query raffles.
     */
    constructor(private readonly _raffleApp: RaffleApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the natillera.
     * @returns The raffles of the natillera, from the latest to start to the earliest.
     */
    public async execute(query: GetRafflesQuery): Promise<Raffle[]> {
        return this._raffleApp.getByNatillera(query.natilleraId);
    }
}
