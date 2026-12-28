import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ContributionApp } from '../contribution.app';
import type { UserStatement } from '../contribution.app';
import { GetUserStatementQuery } from './get-user-statement.query';

/**
 * GetUserStatementQueryHandler handles the GetUserStatementQuery, delegating to the ContributionApp.
 */
@QueryHandler(GetUserStatementQuery)
export class GetUserStatementQueryHandler implements IQueryHandler<GetUserStatementQuery> {
    /**
     * @param _contributionApp - The application service used to query contributions.
     */
    constructor(private readonly _contributionApp: ContributionApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the user.
     * @returns What the user's client, and its dependents, contributed to the active natillera.
     */
    public async execute(query: GetUserStatementQuery): Promise<UserStatement> {
        return this._contributionApp.getStatementOfUser(query.userId);
    }
}
