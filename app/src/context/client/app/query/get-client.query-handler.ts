import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Client } from '../../domain/client';
import { ClientApp } from '../client.app';
import { GetClientQuery } from './get-client.query';

/**
 * GetClientQueryHandler handles the GetClientQuery, delegating to the ClientApp.
 */
@QueryHandler(GetClientQuery)
export class GetClientQueryHandler implements IQueryHandler<GetClientQuery> {
    /**
     * @param _clientApp - The application service used to query clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the client.
     * @returns The client.
     * @throws Exception (404) if the client does not exist.
     */
    public async execute(query: GetClientQuery): Promise<Client> {
        return this._clientApp.getById(query.id);
    }
}
