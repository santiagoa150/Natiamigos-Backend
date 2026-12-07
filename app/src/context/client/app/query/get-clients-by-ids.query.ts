import { IQuery } from '@nestjs/cqrs';

/**
 * ClientSummary is what other contexts read of a client.
 */
export interface ClientSummary {
    readonly id: string;
    readonly name: string;
    readonly phone: string | null;
}

/**
 * GetClientsByIdsQuery asks for the clients with the given identifiers, ordered by name. Identifiers of clients that
 * do not exist are left out.
 */
export class GetClientsByIdsQuery implements IQuery {
    /**
     * @param ids - The identifiers of the clients.
     */
    constructor(public readonly ids: readonly string[]) {}
}
