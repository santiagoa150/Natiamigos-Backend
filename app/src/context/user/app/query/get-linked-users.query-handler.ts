import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { UserApp } from '../user.app';
import { GetLinkedUsersQuery } from './get-linked-users.query';
import type { LinkedUser } from './get-linked-users.query';

/**
 * GetLinkedUsersQueryHandler handles the GetLinkedUsersQuery, delegating to the UserApp use case.
 */
@QueryHandler(GetLinkedUsersQuery)
export class GetLinkedUsersQueryHandler implements IQueryHandler<GetLinkedUsersQuery> {
    /**
     * @param _userApp - The application service used to query users.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifiers of the clients.
     * @returns The users linked to those clients, at most one per client.
     */
    public async execute(query: GetLinkedUsersQuery): Promise<LinkedUser[]> {
        return this._userApp.getLinkedUsers(query.clientIds);
    }
}
