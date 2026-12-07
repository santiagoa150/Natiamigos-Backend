import { Inject, Injectable } from '@nestjs/common';
import { Role } from '../domain/role';
import { ROLE_REPOSITORY } from '../domain/port/role.repository';
import type { RoleRepository } from '../domain/port/role.repository';
import { RoleNameValueObject } from '../domain/value-object/role-name.value-object';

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
     * Finds a role, with its granted modules, by its name.
     * @param name - The name of the role.
     * @returns The matching role, or null if none was found.
     */
    public async getByName(name: string): Promise<Role | null> {
        return this._repository.getByName(RoleNameValueObject.create(name));
    }
}
