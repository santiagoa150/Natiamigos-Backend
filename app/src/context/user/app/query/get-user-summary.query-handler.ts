import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { UserApp } from '../user.app';
import { GetUserSummaryQuery } from './get-user-summary.query';
import type { UserSummary } from './get-user-summary.query';

/**
 * GetUserSummaryQueryHandler handles the GetUserSummaryQuery, delegating to the UserApp use case.
 */
@QueryHandler(GetUserSummaryQuery)
export class GetUserSummaryQueryHandler implements IQueryHandler<GetUserSummaryQuery> {
    /**
     * @param _userApp - The application service used to query users.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the query, looking up the user.
     * @param query - The query carrying the identifier of the user.
     * @returns The summary of the user, or null if none was found.
     */
    public async execute(query: GetUserSummaryQuery): Promise<UserSummary | null> {
        return this._userApp.getSummary(query.id);
    }
}
