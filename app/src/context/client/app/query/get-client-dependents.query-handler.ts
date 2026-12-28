import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ClientApp } from '../client.app';
import { GetClientDependentsQuery } from './get-client-dependents.query';
import { clientSummaryOf } from './get-clients-by-ids.query';
import type { ClientSummary } from './get-clients-by-ids.query';

/**
 * GetClientDependentsQueryHandler handles the GetClientDependentsQuery, delegating to the ClientApp.
 */
@QueryHandler(GetClientDependentsQuery)
export class GetClientDependentsQueryHandler implements IQueryHandler<GetClientDependentsQuery> {
    /**
     * @param _clientApp - The application service used to query clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the holder.
     * @returns Its dependents, ordered by name; none if it has none or does not exist.
     */
    public async execute(query: GetClientDependentsQuery): Promise<ClientSummary[]> {
        const dependents = await this._clientApp.getDependents(query.holderId);
        const holders = await this._clientApp.getHolders(dependents);
        return dependents.map((dependent) => clientSummaryOf(dependent, holders));
    }
}
