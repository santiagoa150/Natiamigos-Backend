import { Inject, Injectable, Logger, HttpStatus } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { CRYPTO_REPOSITORY } from '@shared/domain/port/crypto.repository';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { clientDependencyLockKey } from '../../client/app/client-dependency.lock';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import type { ClientSummary } from '../../client/app/query/get-clients-by-ids.query';
import { GetExistingClientIdsQuery } from '../../client/app/query/get-existing-client-ids.query';
import { EnsureRoleExistsQuery } from '../../role/app/query/ensure-role-exists.query';
import { User } from '../domain/user';
import { USER_REPOSITORY } from '../domain/port/user.repository';
import type { UserRepository } from '../domain/port/user.repository';
import { UserErrorCodes, UserErrorMessages } from '../domain/error/user-error.constant';
import { PasswordValueObject } from '../domain/value-object/password.value-object';
import { EmailValueObject } from '../domain/value-object/email.value-object';
import type { LinkedUser } from './query/get-linked-users.query';
import type { UserSummary } from './query/get-user-summary.query';

/** The longest text to search the unlinked users by. */
const MAX_SEARCH_LENGTH = 100;

/** The most unlinked users a search returns: enough to choose from while typing. */
const UNLINKED_USERS_LIMIT = 10;

/**
 * UserApp orchestrates the user use cases.
 */
@Injectable()
export class UserApp {
    private readonly _logger = new Logger(UserApp.name);

    /**
     * @param _repository - The repository used to persist and query users.
     * @param _cryptoRepository - The repository used to hash and compare sensitive values, such as passwords.
     * @param _queryBus - The query bus used to ask the role context whether a role exists, and the client context
     * whether a client exists and whom it depends on.
     * @param _lockRepository - Keeps linking a user to a client from running at the same time as making that client
     * depend on another one.
     */
    constructor(
        @Inject(USER_REPOSITORY) private readonly _repository: UserRepository,
        @Inject(CRYPTO_REPOSITORY) private readonly _cryptoRepository: CryptoRepository,
        private readonly _queryBus: QueryBus,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Registers a new user, validating its data through the domain and ensuring its email is not already in use.
     * @param name - The name of the user.
     * @param email - The email of the user.
     * @param password - The password of the user.
     * @param role - The role of the user, which the role context validates.
     * @returns The newly registered user.
     * @throws Exception (400) if the password is weak, the role does not exist or other data is not valid.
     * @throws Exception (409) if the email is already in use.
     */
    public async register(name: string, email: string, password: string, role: string): Promise<User> {
        PasswordValueObject.validate(password);
        await this._queryBus.execute(new EnsureRoleExistsQuery(role));
        const hashedPassword = await this._cryptoRepository.hash(password);
        const user = User.register(name, email, hashedPassword, role);

        const existingUser = await this._repository.getByEmail(user.email);
        if (existingUser) {
            throw new Exception(UserErrorMessages.emailAlreadyExists(user.email.toString()), HttpStatus.CONFLICT);
        }

        await this._repository.create(user);
        this._logger.log(`User registered with email: ${user.email.toString()} and role: ${user.role.toString()}`);
        return user;
    }

    /**
     * Finds the summary of a user, for other contexts.
     * @param id - The unique identifier of the user.
     * @returns The summary of the user, or null if none was found.
     */
    public async getSummary(id: string): Promise<UserSummary | null> {
        const user = await this._repository.getById(new IdValueObject(id));
        return user ? this.summaryOf(user) : null;
    }

    /**
     * Checks whether an email and a password belong to a user, comparing the password with the stored hash.
     * @param email - The email of the user.
     * @param password - The password to check.
     * @returns The summary of the user, active or not, or null if the email is unknown or the password is wrong.
     * @throws Exception (400) if the email is not valid.
     */
    public async verifyCredentials(email: string, password: string): Promise<UserSummary | null> {
        const user = await this._repository.getByEmail(EmailValueObject.create(email));
        if (!user || !(await this._cryptoRepository.compare(password, user.password.toString()))) {
            return null;
        }
        return this.summaryOf(user);
    }

    /**
     * Finds the users linked to some clients, for other contexts.
     * @param clientIds - The identifiers of the clients.
     * @returns The linked users, at most one per client.
     */
    public async getLinkedUsers(clientIds: readonly string[]): Promise<LinkedUser[]> {
        if (clientIds.length === 0) {
            return [];
        }
        const users = await this._repository.getByClientIds(clientIds);
        return users.flatMap((user) =>
            user.clientId === null
                ? []
                : [
                      {
                          id: user.id.toString(),
                          name: user.name.toString(),
                          email: user.email.toString(),
                          clientId: user.clientId.toString(),
                      },
                  ],
        );
    }

    /**
     * Finds the first users that are not linked to a client yet, ordered by name, to choose one to link.
     * @param search - Text the name (ignoring case and accents) or the email must contain; every one when blank.
     * @throws Exception (400) if the search text is too long.
     */
    public async searchUnlinked(search?: string): Promise<User[]> {
        const text = search?.trim() ?? '';
        if (text.length > MAX_SEARCH_LENGTH) {
            throw new Exception(UserErrorMessages.invalidSearch(MAX_SEARCH_LENGTH), HttpStatus.BAD_REQUEST);
        }
        return this._repository.searchUnlinked(text === '' ? null : text, UNLINKED_USERS_LIMIT);
    }

    /**
     * Links a user to the client it is, so it sees that client's contributions. A client has at most one user and a
     * user at most one client; linking them again changes nothing. A client that depends on another one cannot be
     * linked: its holder's user sees its contributions. The checks and the link hold the client-dependency lock, so the
     * client does not start depending on another one in between.
     * @param clientId - The identifier of the client.
     * @param userId - The identifier of the user.
     * @param linkedBy - The identifier of the user who links them, for the log.
     * @returns The linked user.
     * @throws Exception (404) if the client or the user does not exist.
     * @throws Exception (409, USER_ALREADY_LINKED) if the user is linked to another client.
     * @throws Exception (409, CLIENT_ALREADY_LINKED) if the client is linked to another user.
     * @throws Exception (409, CLIENT_IS_DEPENDENT) if the client depends on another one.
     */
    public async linkToClient(clientId: string, userId: string, linkedBy: string): Promise<User> {
        return this._lockRepository.runExclusive(clientDependencyLockKey(), () =>
            this.link(clientId, userId, linkedBy),
        );
    }

    private async link(clientId: string, userId: string, linkedBy: string): Promise<User> {
        const [client] = await this._queryBus.execute<GetClientsByIdsQuery, ClientSummary[]>(
            new GetClientsByIdsQuery([clientId]),
        );
        if (!client) {
            throw new Exception(UserErrorMessages.clientNotFound(clientId), HttpStatus.NOT_FOUND);
        }
        if (client.holder) {
            throw new Exception(
                UserErrorMessages.clientIsDependent(clientId, client.holder.id),
                HttpStatus.CONFLICT,
                undefined,
                UserErrorCodes.clientIsDependent,
            );
        }

        const user = await this._repository.getById(new IdValueObject(userId));
        if (!user) {
            throw new Exception(UserErrorMessages.notFound(userId), HttpStatus.NOT_FOUND);
        }
        if (user.clientId?.toString() === clientId) {
            return user;
        }
        this.ensureUnlinked(user);
        const linked = await this._repository.getByClientId(new IdValueObject(clientId));
        if (linked) {
            throw this.clientAlreadyLinked(clientId);
        }

        user.linkTo(clientId);
        if (!(await this._repository.linkClient(user))) {
            // Only when, between the checks and now, the user was linked to a client or the client to another user.
            const current = await this._repository.getById(user.id);
            if (current) {
                this.ensureUnlinked(current);
            }
            throw this.clientAlreadyLinked(clientId);
        }
        this._logger.log(`User ${userId} linked to client ${clientId} by user ${linkedBy}.`);
        return user;
    }

    /**
     * Removes the link between a client and its user, if it has one, so the user no longer sees its contributions.
     * @param clientId - The identifier of the client.
     * @param unlinkedBy - The identifier of the user who unlinks them, for the log.
     * @throws Exception (404) if the client does not exist.
     */
    public async unlinkFromClient(clientId: string, unlinkedBy: string): Promise<void> {
        await this.ensureClientExists(clientId);
        if (await this._repository.unlinkClient(new IdValueObject(clientId))) {
            this._logger.log(`Client ${clientId} unlinked from its user by user ${unlinkedBy}.`);
        }
    }

    private async ensureClientExists(clientId: string): Promise<void> {
        const existing = await this._queryBus.execute<GetExistingClientIdsQuery, string[]>(
            new GetExistingClientIdsQuery([clientId]),
        );
        if (!existing.includes(clientId)) {
            throw new Exception(UserErrorMessages.clientNotFound(clientId), HttpStatus.NOT_FOUND);
        }
    }

    private ensureUnlinked(user: User): void {
        if (user.clientId !== null) {
            throw new Exception(
                UserErrorMessages.userAlreadyLinked(user.email.toString()),
                HttpStatus.CONFLICT,
                undefined,
                UserErrorCodes.userAlreadyLinked,
            );
        }
    }

    private clientAlreadyLinked(clientId: string): Exception {
        return new Exception(
            UserErrorMessages.clientAlreadyLinked(clientId),
            HttpStatus.CONFLICT,
            undefined,
            UserErrorCodes.clientAlreadyLinked,
        );
    }

    private summaryOf(user: User): UserSummary {
        return {
            id: user.id.toString(),
            email: user.email.toString(),
            active: user.status.isActive(),
            role: user.role.toString(),
            clientId: user.clientId?.toString() ?? null,
        };
    }
}
