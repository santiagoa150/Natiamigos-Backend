import { IQuery } from '@nestjs/cqrs';
import type { Client } from '../../domain/client';

/**
 * ClientHolder is the client a dependent depends on, as other contexts see it.
 */
export interface ClientHolder {
    readonly id: string;
    readonly name: string;
}

/**
 * ClientSummary is what other contexts read of a client.
 */
export interface ClientSummary {
    readonly id: string;
    readonly name: string;
    readonly phone: string | null;
    /** The client it depends on, or null when it depends on no one. */
    readonly holder: ClientHolder | null;
}

/**
 * Builds the summary other contexts read of a client.
 * @param client - The client.
 * @param holders - The holders of the clients, by identifier; the client's, if it has one, among them.
 */
export function clientSummaryOf(client: Client, holders: ReadonlyMap<string, Client>): ClientSummary {
    const holder = client.holderId === null ? undefined : holders.get(client.holderId.toString());
    return {
        id: client.id.toString(),
        name: client.name.toString(),
        phone: client.phone?.toString() ?? null,
        holder: holder ? { id: holder.id.toString(), name: holder.name.toString() } : null,
    };
}

/**
 * GetClientsByIdsQuery asks for the clients with the given identifiers, ordered by name with each dependent right
 * below its holder. Identifiers of clients that do not exist are left out.
 */
export class GetClientsByIdsQuery implements IQuery {
    /**
     * @param ids - The identifiers of the clients.
     */
    constructor(public readonly ids: readonly string[]) {}
}
