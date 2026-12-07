import { Role } from '../role';
import { RoleNameValueObject } from '../value-object/role-name.value-object';

export const ROLE_REPOSITORY = Symbol('ROLE_REPOSITORY');

/**
 * RoleRepository defines the persistence operations available for the Role aggregate.
 */
export interface RoleRepository {
    /**
     * Finds a role, with its granted modules, by its name.
     * @param name - The name of the role.
     * @returns The matching role, or null if none was found.
     */
    getByName(name: RoleNameValueObject): Promise<Role | null>;
}
