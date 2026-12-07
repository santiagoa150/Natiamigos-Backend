import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SystemModuleApp } from '../system-module.app';
import { SystemModule } from '../../domain/system-module';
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
     * Executes the query, returning the enabled modules granted to the user.
     * @param query - The query carrying the user identifier.
     * @returns The enabled modules granted to the user's role.
     */
    public async execute(query: GetUserSystemModulesQuery): Promise<SystemModule[]> {
        return this._systemModuleApp.getForUser(query.userId);
    }
}
