import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Client } from '../../domain/client';
import { ClientApp } from '../client.app';
import { GetClientHoldersQuery } from './get-client-holders.query';

/**
 * GetClientHoldersQueryHandler handles the GetClientHoldersQuery, delegating to the ClientApp.
 */
@QueryHandler(GetClientHoldersQuery)
export class GetClientHoldersQueryHandler implements IQueryHandler<GetClientHoldersQuery> {
    /**
     * @param _clientApp - The application service used to query clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the clients.
     * @returns The holders of the clients, by identifier.
     */
    public async execute(query: GetClientHoldersQuery): Promise<Map<string, Client>> {
        return this._clientApp.getHolders(query.clients);
    }
}
