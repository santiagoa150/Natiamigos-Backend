import { IQuery } from '@nestjs/cqrs';

/**
 * GetRoleByNameQuery carries the name used to look up a role.
 */
export class GetRoleByNameQuery implements IQuery {
    /**
     * @param name - The name of the role to look up.
     */
    constructor(public readonly name: string) {}
}
