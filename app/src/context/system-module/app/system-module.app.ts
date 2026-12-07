import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { GetUserByIdQuery } from '../../user/app/query/get-user-by-id.query';
import type { User } from '../../user/domain/user';
import { GetRoleByNameQuery } from '../../role/app/query/get-role-by-name.query';
import type { Role } from '../../role/domain/role';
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
        const user = await this._queryBus.execute<GetUserByIdQuery, User | null>(new GetUserByIdQuery(userId));
        if (!user) {
            throw new Exception(SystemModuleErrorMessages.userNotFound(), HttpStatus.UNAUTHORIZED);
        }

        const roleName = user.role.toString();
        const role = await this._queryBus.execute<GetRoleByNameQuery, Role | null>(new GetRoleByNameQuery(roleName));
        if (!role) {
            this._logger.warn(`Role "${roleName}" of user ${userId} does not exist; no modules granted.`);
            return { modules: [], defaultModule: null };
        }

        const enabled = await this._repository.getEnabled();
        const modules = enabled
            .filter((module) => role.grants(module.name.toString()))
            .sort((first, second) => role.compareModules(first.name.toString(), second.name.toString()));
        const defaultModule = role.defaultModuleAmong(modules.map((module) => module.name.toString()));
        return { modules, defaultModule };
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
