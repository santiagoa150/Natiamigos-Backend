import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { User } from '../../domain/user';
import { UserApp } from '../user.app';
import { GetUnlinkedUsersQuery } from './get-unlinked-users.query';

/**
 * GetUnlinkedUsersQueryHandler handles the GetUnlinkedUsersQuery, delegating to the UserApp use case.
 */
@QueryHandler(GetUnlinkedUsersQuery)
export class GetUnlinkedUsersQueryHandler implements IQueryHandler<GetUnlinkedUsersQuery> {
    /**
     * @param _userApp - The application service used to query users.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the search text.
     * @returns The first unlinked users that match, ordered by name.
     * @throws Exception (400) if the search text is too long.
     */
    public async execute(query: GetUnlinkedUsersQuery): Promise<User[]> {
        return this._userApp.searchUnlinked(query.search);
    }
}
