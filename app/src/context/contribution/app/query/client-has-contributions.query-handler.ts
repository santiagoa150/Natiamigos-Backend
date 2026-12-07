import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ContributionApp } from '../contribution.app';
import { ClientHasContributionsQuery } from './client-has-contributions.query';

/**
 * ClientHasContributionsQueryHandler handles the ClientHasContributionsQuery, delegating to the ContributionApp.
 */
@QueryHandler(ClientHasContributionsQuery)
export class ClientHasContributionsQueryHandler implements IQueryHandler<ClientHasContributionsQuery> {
    /**
     * @param _contributionApp - The application service used to query contributions.
     */
    constructor(private readonly _contributionApp: ContributionApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the natillera and the client.
     * @returns Whether the client has contributed to the natillera.
     */
    public async execute(query: ClientHasContributionsQuery): Promise<boolean> {
        return this._contributionApp.hasContributions(query.natilleraId, query.clientId);
    }
}
