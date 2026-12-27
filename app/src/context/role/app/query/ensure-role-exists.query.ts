import { IQuery } from '@nestjs/cqrs';

/**
 * EnsureRoleExistsQuery asks the role context whether a role name is one of the roles of the application. It answers
 * nothing: it fails with a 400 when the role is not valid.
 */
export class EnsureRoleExistsQuery implements IQuery {
    /**
     * @param name - The name of the role.
     */
    constructor(public readonly name: string) {}
}
