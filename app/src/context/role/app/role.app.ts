import { Inject, Injectable } from '@nestjs/common';
import { ROLE_REPOSITORY } from '../domain/port/role.repository';
import type { RoleRepository } from '../domain/port/role.repository';
import { RoleNameValueObject } from '../domain/value-object/role-name.value-object';
import type { RoleModules } from './query/get-role-modules.query';

/**
 * RoleApp orchestrates the role use cases.
 */
@Injectable()
export class RoleApp {
    /**
     * @param _repository - The repository used to persist and query roles.
     */
    constructor(@Inject(ROLE_REPOSITORY) private readonly _repository: RoleRepository) {}

    /**
     * Checks that a name is one of the roles of the application.
     * @param name - The name of the role.
     * @throws Exception (400) if it is not.
     */
    public ensureExists(name: string): void {
        RoleNameValueObject.validate(name);
    }

    /**
     * Picks which of the given modules a role grants, in the order the role shows them, and the module its users land
     * on.
     * @param roleName - The name of the role.
     * @param moduleNames - The names of the modules to choose from.
     * @returns The granted modules and the default one, or null if the role does not exist.
     * @throws Exception (400) if the name is not one of the roles of the application.
     */
    public async modulesOf(roleName: string, moduleNames: readonly string[]): Promise<RoleModules | null> {
        const role = await this._repository.getByName(RoleNameValueObject.create(roleName));
        if (!role) {
            return null;
        }
        const modules = moduleNames.filter((name) => role.grants(name)).sort((a, b) => role.compareModules(a, b));
        return { modules, defaultModule: role.defaultModuleAmong(modules) };
    }
}
