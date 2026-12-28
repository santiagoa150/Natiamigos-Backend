import { IQuery } from '@nestjs/cqrs';

/**
 * GetClientDependentsQuery asks for the clients that depend on a client, ordered by name.
 */
export class GetClientDependentsQuery implements IQuery {
    /**
     * @param holderId - The identifier of the holder.
     */
    constructor(public readonly holderId: string) {}
}
