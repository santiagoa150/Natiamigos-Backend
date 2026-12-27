import { IQuery } from '@nestjs/cqrs';

/**
 * LinkedUser is the user linked to a client, as other contexts see it.
 */
export interface LinkedUser {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    /** The client the user is linked to. */
    readonly clientId: string;
}

/**
 * GetLinkedUsersQuery asks for the users linked to some clients.
 */
export class GetLinkedUsersQuery implements IQuery {
    /**
     * @param clientIds - The identifiers of the clients.
     */
    constructor(public readonly clientIds: readonly string[]) {}
}
