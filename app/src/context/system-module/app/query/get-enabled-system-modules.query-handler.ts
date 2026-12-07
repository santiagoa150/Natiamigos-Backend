import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SystemModuleApp } from '../system-module.app';
import { SystemModule } from '../../domain/system-module';
import { GetEnabledSystemModulesQuery } from './get-enabled-system-modules.query';

/**
 * GetEnabledSystemModulesQueryHandler handles the GetEnabledSystemModulesQuery, delegating to the SystemModuleApp.
 */
@QueryHandler(GetEnabledSystemModulesQuery)
export class GetEnabledSystemModulesQueryHandler implements IQueryHandler<GetEnabledSystemModulesQuery> {
    /**
     * @param _systemModuleApp - The application service used to query system modules.
     */
    constructor(private readonly _systemModuleApp: SystemModuleApp) {}

    /**
     * Executes the query, returning the enabled modules.
     * @returns The enabled modules.
     */
    public async execute(): Promise<SystemModule[]> {
        return this._systemModuleApp.getEnabled();
    }
}
