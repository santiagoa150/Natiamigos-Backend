import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { UserApp } from '../user.app';
import { User } from '../../domain/user';
import { GetUserByIdQuery } from './get-user-by-id.query';

/**
 * GetUserByIdQueryHandler handles the GetUserByIdQuery, delegating to the UserApp use case.
 */
@QueryHandler(GetUserByIdQuery)
export class GetUserByIdQueryHandler implements IQueryHandler<GetUserByIdQuery> {
    /**
     * @param _userApp - The application service used to query users.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the query, looking up a user by its identifier.
     * @param query - The query carrying the identifier to look up.
     * @returns The matching user, or null if none was found.
     */
    public async execute(query: GetUserByIdQuery): Promise<User | null> {
        return this._userApp.getById(query.id);
    }
}
