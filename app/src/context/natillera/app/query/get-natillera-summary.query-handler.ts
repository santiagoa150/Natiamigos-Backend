import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { GetNatilleraSummaryQuery } from './get-natillera-summary.query';
import type { NatilleraSummary } from './get-natillera-summary.query';

/**
 * GetNatilleraSummaryQueryHandler handles the GetNatilleraSummaryQuery, delegating to the NatilleraApp.
 */
@QueryHandler(GetNatilleraSummaryQuery)
export class GetNatilleraSummaryQueryHandler implements IQueryHandler<GetNatilleraSummaryQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the natillera.
     * @returns The summary of the natillera, or null if it does not exist.
     */
    public async execute(query: GetNatilleraSummaryQuery): Promise<NatilleraSummary | null> {
        return this._natilleraApp.getSummary(query.natilleraId);
    }
}
