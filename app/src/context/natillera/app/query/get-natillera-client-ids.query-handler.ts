import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { GetNatilleraClientIdsQuery } from './get-natillera-client-ids.query';

/**
 * GetNatilleraClientIdsQueryHandler handles the GetNatilleraClientIdsQuery, delegating to the NatilleraApp.
 */
@QueryHandler(GetNatilleraClientIdsQuery)
export class GetNatilleraClientIdsQueryHandler implements IQueryHandler<GetNatilleraClientIdsQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the natillera.
     * @returns The identifiers of its clients, or null if the natillera does not exist.
     */
    public async execute(query: GetNatilleraClientIdsQuery): Promise<string[] | null> {
        return this._natilleraApp.getClientIds(query.natilleraId);
    }
}
