import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { User } from '../user';
import { EmailValueObject } from '../value-object/email.value-object';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

/**
 * UserRepository defines the persistence operations available for the User aggregate.
 */
export interface UserRepository {
    /**
     * Persists a new user.
     * @param user - The user to persist.
     */
    create(user: User): Promise<void>;

    /**
     * Finds a user by its identifier.
     * @param id - The identifier of the user.
     * @returns The matching user, or null if none was found.
     */
    getById(id: IdValueObject): Promise<User | null>;

    /**
     * Finds a user by its email.
     * @param email - The email of the user.
     * @returns The matching user, or null if none was found.
     */
    getByEmail(email: EmailValueObject): Promise<User | null>;

    /**
     * Finds the user linked to a client.
     * @param clientId - The identifier of the client.
     * @returns The linked user, or null if the client has none.
     */
    getByClientId(clientId: IdValueObject): Promise<User | null>;

    /**
     * Finds the users linked to any of the given clients.
     * @param clientIds - The identifiers of the clients.
     * @returns The linked users, at most one per client.
     */
    getByClientIds(clientIds: readonly string[]): Promise<User[]>;

    /**
     * Finds the users that are not linked to a client, ordered by name.
     * @param text - Text the name (ignoring case and accents) or the email must contain; ignored when null.
     * @param limit - The most users to return.
     */
    searchUnlinked(text: string | null, limit: number): Promise<User[]>;

    /**
     * Saves the client of a user that had none, in a single statement: it is not saved if, meanwhile, the user was
     * linked to a client or the client to another user.
     * @param user - The user, already linked to its client.
     * @returns Whether the link was saved.
     */
    linkClient(user: User): Promise<boolean>;

    /**
     * Removes the link between a client and its user, if it has one.
     * @param clientId - The identifier of the client.
     * @returns Whether a user was linked to the client.
     */
    unlinkClient(clientId: IdValueObject): Promise<boolean>;
}
