import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { RoleApp } from '../role.app';
import { Role } from '../../domain/role';
import { GetRoleByNameQuery } from './get-role-by-name.query';

/**
 * GetRoleByNameQueryHandler handles the GetRoleByNameQuery, delegating to the RoleApp use case.
 */
@QueryHandler(GetRoleByNameQuery)
export class GetRoleByNameQueryHandler implements IQueryHandler<GetRoleByNameQuery> {
    /**
     * @param _roleApp - The application service used to query roles.
     */
    constructor(private readonly _roleApp: RoleApp) {}

    /**
     * Executes the query, looking up a role by name.
     * @param query - The query carrying the name to look up.
     * @returns The matching role, or null if none was found.
     */
    public async execute(query: GetRoleByNameQuery): Promise<Role | null> {
        return this._roleApp.getByName(query.name);
    }
}
