import { IQuery } from '@nestjs/cqrs';

/**
 * RoleModules are the modules a role grants among some, in the order the role shows them, and the one its users land
 * on. It is what the role context tells other contexts about a role, instead of the Role entity.
 */
export interface RoleModules {
    /** The names of the granted modules, in display order. */
    readonly modules: string[];
    /** The name of the module the users land on, or null when the role grants none of them. */
    readonly defaultModule: string | null;
}

/**
 * GetRoleModulesQuery asks which of the given modules a role grants, in its order, and its default one.
 */
export class GetRoleModulesQuery implements IQuery {
    /**
     * @param roleName - The name of the role.
     * @param moduleNames - The names of the modules to choose from, such as the enabled ones.
     */
    constructor(
        public readonly roleName: string,
        public readonly moduleNames: readonly string[],
    ) {}
}
