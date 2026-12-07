import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ContributionApp } from '../contribution.app';
import type { Consolidated } from '../contribution.app';
import { GetConsolidatedQuery } from './get-consolidated.query';

/**
 * GetConsolidatedQueryHandler handles the GetConsolidatedQuery, delegating to the ContributionApp.
 */
@QueryHandler(GetConsolidatedQuery)
export class GetConsolidatedQueryHandler implements IQueryHandler<GetConsolidatedQuery> {
    /**
     * @param _contributionApp - The application service used to query contributions.
     */
    constructor(private readonly _contributionApp: ContributionApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the natillera.
     * @returns The contributions of every client of the natillera.
     */
    public async execute(query: GetConsolidatedQuery): Promise<Consolidated> {
        return this._contributionApp.getConsolidated(query.natilleraId);
    }
}
