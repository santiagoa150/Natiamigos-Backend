import type { Page, Pagination } from '@shared/domain/pagination/pagination';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Client } from '../client';

export const CLIENT_REPOSITORY = Symbol('CLIENT_REPOSITORY');

/**
 * ClientSearch narrows the clients that are listed.
 */
export interface ClientSearch {
    readonly pagination: Pagination;
    /** Text the name or the phone must contain; ignored when null. */
    readonly text: string | null;
    /** Only the clients with these identifiers; every client when null. */
    readonly ids: readonly string[] | null;
}

/**
 * ClientRepository defines the persistence operations available for the Client aggregate.
 */
export interface ClientRepository {
    /**
     * Persists a new client.
     * @param client - The client to persist.
     */
    create(client: Client): Promise<void>;

    /**
     * Persists the name and the phone of an existing client. Its holder is left as stored: it changes with
     * updateHolder, under the client-dependency lock.
     * @param client - The client to update.
     */
    update(client: Client): Promise<void>;

    /**
     * Persists the holder of an existing client.
     * @param client - The client whose holder changed.
     */
    updateHolder(client: Client): Promise<void>;

    /**
     * Finds a client by its identifier.
     * @param id - The identifier of the client.
     * @returns The matching client, or null if none was found.
     */
    getById(id: IdValueObject): Promise<Client | null>;

    /**
     * Finds one page of the clients that match the search, ordered by name. A dependent goes right below its holder
     * when the holder matches the search too, and by its own name otherwise.
     * @param search - What to look for and which page.
     */
    search(search: ClientSearch): Promise<Page<Client>>;

    /**
     * Finds the clients that depend on a client.
     * @param holderId - The identifier of the holder.
     * @returns Its dependents, ordered by name.
     */
    getDependents(holderId: IdValueObject): Promise<Client[]>;

    /**
     * Finds the clients with the given identifiers, ordered by name like search.
     * @param ids - The identifiers to look for.
     * @returns The clients that exist.
     */
    getByIds(ids: readonly string[]): Promise<Client[]>;

    /**
     * Finds which of the given identifiers belong to existing clients.
     * @param ids - The identifiers to look for.
     * @returns The identifiers that exist.
     */
    getExistingIds(ids: readonly string[]): Promise<string[]>;
}
