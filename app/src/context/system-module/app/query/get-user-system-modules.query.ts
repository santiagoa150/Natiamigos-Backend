import { IQuery } from '@nestjs/cqrs';

/**
 * GetUserSystemModulesQuery requests the enabled system modules granted to a user through its role.
 */
export class GetUserSystemModulesQuery implements IQuery {
    /**
     * @param userId - The unique identifier of the user.
     */
    constructor(public readonly userId: string) {}
}
