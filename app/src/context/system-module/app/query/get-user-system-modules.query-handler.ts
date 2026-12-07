import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SystemModuleApp } from '../system-module.app';
import type { UserSystemModules } from '../system-module.app';
import { GetUserSystemModulesQuery } from './get-user-system-modules.query';

/**
 * GetUserSystemModulesQueryHandler handles the GetUserSystemModulesQuery, delegating to the SystemModuleApp.
 */
@QueryHandler(GetUserSystemModulesQuery)
export class GetUserSystemModulesQueryHandler implements IQueryHandler<GetUserSystemModulesQuery> {
    /**
     * @param _systemModuleApp - The application service used to query system modules.
     */
    constructor(private readonly _systemModuleApp: SystemModuleApp) {}

    /**
     * Executes the query, returning the enabled modules granted to the user and the default one.
     * @param query - The query carrying the user identifier.
     * @returns The enabled modules granted to the user's role, in order, and the default one.
     */
    public async execute(query: GetUserSystemModulesQuery): Promise<UserSystemModules> {
        return this._systemModuleApp.getForUser(query.userId);
    }
}
