import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { GetNatilleraYearsMissingHolderQuery } from './get-natillera-years-missing-holder.query';

/**
 * GetNatilleraYearsMissingHolderQueryHandler handles the GetNatilleraYearsMissingHolderQuery, delegating to the
 * NatilleraApp.
 */
@QueryHandler(GetNatilleraYearsMissingHolderQuery)
export class GetNatilleraYearsMissingHolderQueryHandler implements IQueryHandler<GetNatilleraYearsMissingHolderQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the client and the holder.
     * @returns The years of the natilleras the client takes part in and the holder does not, from the most recent.
     */
    public async execute(query: GetNatilleraYearsMissingHolderQuery): Promise<number[]> {
        return this._natilleraApp.getYearsMissingHolder(query.clientId, query.holderId);
    }
}
