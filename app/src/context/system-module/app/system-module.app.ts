import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { GetUserSummaryQuery } from '../../user/app/query/get-user-summary.query';
import type { UserSummary } from '../../user/app/query/get-user-summary.query';
import { GetRoleModulesQuery } from '../../role/app/query/get-role-modules.query';
import type { RoleModules } from '../../role/app/query/get-role-modules.query';
import { SystemModuleErrorMessages } from '../domain/error/system-module-error.constant';
import { SystemModule } from '../domain/system-module';
import { SYSTEM_MODULE_REPOSITORY } from '../domain/port/system-module.repository';
import type { SystemModuleRepository } from '../domain/port/system-module.repository';

/**
 * UserSystemModules are the modules a user can use, in the order its role shows them, and the one it lands on.
 */
export interface UserSystemModules {
    readonly modules: SystemModule[];
    /** The name of the module the user lands on, or null when no module is available. */
    readonly defaultModule: string | null;
}

/**
 * SystemModuleApp orchestrates the system module use cases.
 */
@Injectable()
export class SystemModuleApp {
    private readonly _logger = new Logger(SystemModuleApp.name);

    /**
     * @param _repository - The repository used to persist and query system modules.
     * @param _queryBus - The query bus used to look up the user and its role in their own contexts.
     */
    constructor(
        @Inject(SYSTEM_MODULE_REPOSITORY) private readonly _repository: SystemModuleRepository,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Finds the enabled modules granted to a user through its role, in the order the role sets, and the module
     * the user lands on. The role is read from the database on every call, so a role change applies without
     * logging in again.
     * @param userId - The unique identifier of the user.
     * @returns The enabled modules granted to the user's role, in order, and the default one.
     */
    public async getForUser(userId: string): Promise<UserSystemModules> {
        const user = await this._queryBus.execute<GetUserSummaryQuery, UserSummary | null>(
            new GetUserSummaryQuery(userId),
        );
        if (!user) {
            throw new Exception(SystemModuleErrorMessages.userNotFound(), HttpStatus.UNAUTHORIZED);
        }

        const enabled = await this._repository.getEnabled();
        const granted = await this._queryBus.execute<GetRoleModulesQuery, RoleModules | null>(
            new GetRoleModulesQuery(
                user.role,
                enabled.map((module) => module.name.toString()),
            ),
        );
        if (!granted) {
            this._logger.warn(`Role "${user.role}" of user ${userId} does not exist; no modules granted.`);
            return { modules: [], defaultModule: null };
        }

        const byName = new Map(enabled.map((module) => [module.name.toString(), module]));
        const modules = granted.modules.flatMap((name) => byName.get(name) ?? []);
        return { modules, defaultModule: granted.defaultModule };
    }

    /**
     * Whether a user can use at least one of the given modules: the module is enabled and the user's role grants it.
     * @param userId - The unique identifier of the user.
     * @param moduleNames - The names of the modules.
     */
    public async userHasAny(userId: string, moduleNames: readonly string[]): Promise<boolean> {
        const { modules } = await this.getForUser(userId);
        return modules.some((module) => moduleNames.includes(module.name.toString()));
    }
}
