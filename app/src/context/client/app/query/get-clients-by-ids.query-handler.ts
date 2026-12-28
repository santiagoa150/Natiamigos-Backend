import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ClientApp } from '../client.app';
import { clientSummaryOf, GetClientsByIdsQuery } from './get-clients-by-ids.query';
import type { ClientSummary } from './get-clients-by-ids.query';

/**
 * GetClientsByIdsQueryHandler handles the GetClientsByIdsQuery, delegating to the ClientApp.
 */
@QueryHandler(GetClientsByIdsQuery)
export class GetClientsByIdsQueryHandler implements IQueryHandler<GetClientsByIdsQuery> {
    /**
     * @param _clientApp - The application service used to query clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifiers of the clients.
     * @returns The clients that exist, ordered by name with each dependent right below its holder.
     */
    public async execute(query: GetClientsByIdsQuery): Promise<ClientSummary[]> {
        const clients = await this._clientApp.getByIds(query.ids);
        const holders = await this._clientApp.getHolders(clients);
        return clients.map((client) => clientSummaryOf(client, holders));
    }
}
