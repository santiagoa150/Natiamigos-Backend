import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { RoleApp } from '../role.app';
import { GetRoleModulesQuery } from './get-role-modules.query';
import type { RoleModules } from './get-role-modules.query';

/**
 * GetRoleModulesQueryHandler handles the GetRoleModulesQuery, delegating to the RoleApp use case.
 */
@QueryHandler(GetRoleModulesQuery)
export class GetRoleModulesQueryHandler implements IQueryHandler<GetRoleModulesQuery> {
    /**
     * @param _roleApp - The application service used to query roles.
     */
    constructor(private readonly _roleApp: RoleApp) {}

    /**
     * Executes the query, picking the modules the role grants.
     * @param query - The query carrying the role and the modules to choose from.
     * @returns The granted modules in order and the default one, or null if the role does not exist.
     */
    public async execute(query: GetRoleModulesQuery): Promise<RoleModules | null> {
        return this._roleApp.modulesOf(query.roleName, query.moduleNames);
    }
}
