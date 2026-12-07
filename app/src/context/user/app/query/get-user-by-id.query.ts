import { IQuery } from '@nestjs/cqrs';

/**
 * GetUserByIdQuery carries the identifier used to look up a user.
 */
export class GetUserByIdQuery implements IQuery {
    /**
     * @param id - The unique identifier of the user to look up.
     */
    constructor(public readonly id: string) {}
}
