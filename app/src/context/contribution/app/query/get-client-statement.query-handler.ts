import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ContributionApp } from '../contribution.app';
import type { ClientStatement } from '../contribution.app';
import { GetClientStatementQuery } from './get-client-statement.query';

/**
 * GetClientStatementQueryHandler handles the GetClientStatementQuery, delegating to the ContributionApp.
 */
@QueryHandler(GetClientStatementQuery)
export class GetClientStatementQueryHandler implements IQueryHandler<GetClientStatementQuery> {
    /**
     * @param _contributionApp - The application service used to query contributions.
     */
    constructor(private readonly _contributionApp: ContributionApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the natillera and the client.
     * @returns What the client contributed to the natillera.
     */
    public async execute(query: GetClientStatementQuery): Promise<ClientStatement> {
        return this._contributionApp.getStatement(query.natilleraId, query.clientId);
    }
}
