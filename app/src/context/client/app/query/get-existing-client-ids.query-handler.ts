import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ClientApp } from '../client.app';
import { GetExistingClientIdsQuery } from './get-existing-client-ids.query';

/**
 * GetExistingClientIdsQueryHandler handles the GetExistingClientIdsQuery, delegating to the ClientApp.
 */
@QueryHandler(GetExistingClientIdsQuery)
export class GetExistingClientIdsQueryHandler implements IQueryHandler<GetExistingClientIdsQuery> {
    /**
     * @param _clientApp - The application service used to query clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifiers to look for.
     * @returns The identifiers that belong to existing clients.
     */
    public async execute(query: GetExistingClientIdsQuery): Promise<string[]> {
        return this._clientApp.getExistingIds(query.ids);
    }
}
