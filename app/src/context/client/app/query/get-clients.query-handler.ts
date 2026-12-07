import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import type { Page } from '@shared/domain/pagination/pagination';
import { ClientApp } from '../client.app';
import { Client } from '../../domain/client';
import { GetClientsQuery } from './get-clients.query';

/**
 * GetClientsQueryHandler handles the GetClientsQuery, delegating to the ClientApp.
 */
@QueryHandler(GetClientsQuery)
export class GetClientsQueryHandler implements IQueryHandler<GetClientsQuery> {
    /**
     * @param _clientApp - The application service used to query clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the page and the filter.
     * @returns The requested page of clients.
     */
    public async execute(query: GetClientsQuery): Promise<Page<Client>> {
        return this._clientApp.search(query.page, query.pageSize, query.filter);
    }
}
