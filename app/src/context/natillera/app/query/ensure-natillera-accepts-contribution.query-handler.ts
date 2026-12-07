import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { EnsureNatilleraAcceptsContributionQuery } from './ensure-natillera-accepts-contribution.query';

/**
 * EnsureNatilleraAcceptsContributionQueryHandler handles the EnsureNatilleraAcceptsContributionQuery, delegating to
 * the NatilleraApp.
 */
@QueryHandler(EnsureNatilleraAcceptsContributionQuery)
export class EnsureNatilleraAcceptsContributionQueryHandler implements IQueryHandler<EnsureNatilleraAcceptsContributionQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the natillera and the client.
     * @throws Exception (404) if the natillera does not exist.
     * @throws Exception (409) if the natillera is finished or the client does not take part in it.
     */
    public async execute(query: EnsureNatilleraAcceptsContributionQuery): Promise<void> {
        await this._natilleraApp.ensureAcceptsContribution(query.natilleraId, query.clientId);
    }
}
