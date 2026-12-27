import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { UserApp } from '../user.app';
import type { UserSummary } from './get-user-summary.query';
import { VerifyUserCredentialsQuery } from './verify-user-credentials.query';

/**
 * VerifyUserCredentialsQueryHandler handles the VerifyUserCredentialsQuery, delegating to the UserApp use case.
 */
@QueryHandler(VerifyUserCredentialsQuery)
export class VerifyUserCredentialsQueryHandler implements IQueryHandler<VerifyUserCredentialsQuery> {
    /**
     * @param _userApp - The application service used to check credentials.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the query, checking the credentials.
     * @param query - The query carrying the email and the password.
     * @returns The summary of the user, active or not, or null if the email is unknown or the password is wrong.
     */
    public async execute(query: VerifyUserCredentialsQuery): Promise<UserSummary | null> {
        return this._userApp.verifyCredentials(query.email, query.password);
    }
}
