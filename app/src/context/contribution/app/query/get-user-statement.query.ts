import { IQuery } from '@nestjs/cqrs';

/**
 * GetUserStatementQuery asks what the client a user is linked to contributed to the active natillera.
 */
export class GetUserStatementQuery implements IQuery {
    /**
     * @param userId - The identifier of the user.
     */
    constructor(public readonly userId: string) {}
}
