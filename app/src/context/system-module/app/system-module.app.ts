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
     * Finds the enabled modules granted to a user through its role.
     * The role is read from the database on every call, so a role change applies without logging in again.
     * @param userId - The unique identifier of the user.
     * @returns The enabled modules granted to the user's role, ordered by name.
     */
    public async getForUser(userId: string): Promise<SystemModule[]> {
        const user = await this._queryBus.execute<GetUserByIdQuery, User | null>(new GetUserByIdQuery(userId));
        if (!user) {
            throw new Exception(SystemModuleErrorMessages.userNotFound(), HttpStatus.UNAUTHORIZED);
        }

        const roleName = user.role.toString();
        const role = await this._queryBus.execute<GetRoleByNameQuery, Role | null>(new GetRoleByNameQuery(roleName));
        if (!role) {
            this._logger.warn(`Role "${roleName}" of user ${userId} does not exist; no modules granted.`);
            return [];
        }

        const modules = await this._repository.getEnabled();
        return modules.filter((module) => role.grants(module.name.toString()));
    }
}
