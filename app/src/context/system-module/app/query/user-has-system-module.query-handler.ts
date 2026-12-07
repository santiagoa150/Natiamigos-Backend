import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SystemModuleApp } from '../system-module.app';
import { UserHasSystemModuleQuery } from './user-has-system-module.query';

/**
 * UserHasSystemModuleQueryHandler handles the UserHasSystemModuleQuery, delegating to the SystemModuleApp.
 */
@QueryHandler(UserHasSystemModuleQuery)
export class UserHasSystemModuleQueryHandler implements IQueryHandler<UserHasSystemModuleQuery> {
    /**
     * @param _systemModuleApp - The application service used to query system modules.
     */
    constructor(private readonly _systemModuleApp: SystemModuleApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the user identifier and the module name.
     * @returns Whether the user can use the module.
     */
    public async execute(query: UserHasSystemModuleQuery): Promise<boolean> {
        return this._systemModuleApp.userHas(query.userId, query.moduleName);
    }
}
