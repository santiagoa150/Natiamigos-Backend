import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { Pagination } from '@shared/domain/pagination/pagination';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import type { Page } from '@shared/domain/pagination/pagination';
import { AddClientToActiveNatilleraCommand } from '../../natillera/app/command/add-client-to-active-natillera.command';
import { EnsureActiveNatilleraAcceptsClientQuery } from '../../natillera/app/query/ensure-active-natillera-accepts-client.query';
import { GetNatilleraClientIdsQuery } from '../../natillera/app/query/get-natillera-client-ids.query';
import { GetNatilleraYearsMissingHolderQuery } from '../../natillera/app/query/get-natillera-years-missing-holder.query';
import { GetLinkedUsersQuery } from '../../user/app/query/get-linked-users.query';
import type { LinkedUser } from '../../user/app/query/get-linked-users.query';
import { Client } from '../domain/client';
import { ClientErrorCodes, ClientErrorMessages } from '../domain/error/client-error.constant';
import { CLIENT_REPOSITORY } from '../domain/port/client.repository';
import type { ClientRepository } from '../domain/port/client.repository';
import { clientDependencyLockKey } from './client-dependency.lock';

const MAX_SEARCH_LENGTH = 100;

/**
 * ClientFilter narrows the clients that are listed.
 */
export interface ClientFilter {
    /** Text the name or the phone must contain. */
    readonly search?: string;
    /** Only the clients that take part in this natillera. */
    readonly natilleraId?: string;
}

/**
 * ClientApp orchestrates the client use cases.
 */
@Injectable()
export class ClientApp {
    private readonly _logger = new Logger(ClientApp.name);

    /**
     * @param _repository - The repository used to persist and query clients.
     * @param _queryBus - The query bus used to ask the natillera context about its natilleras and their clients, and
     * the user context which users the clients are linked to.
     * @param _commandBus - The command bus used to add clients to the active natillera.
     * @param _lockRepository - Keeps changing the holder of a client from running at the same time as whatever else
     * the rules between holders and dependents depend on.
     */
    constructor(
        @Inject(CLIENT_REPOSITORY) private readonly _repository: ClientRepository,
        private readonly _queryBus: QueryBus,
        private readonly _commandBus: CommandBus,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Registers a new client, validating its data through the domain and, if asked, adds it to the active natillera.
     * The natillera is checked before the client is saved, so a client that cannot join it is not registered.
     * @param name - The name of the client.
     * @param phone - The phone number of the client; optional.
     * @param joinActiveNatillera - Whether the client also joins the active natillera.
     * @param holderId - The identifier of the client it depends on; it depends on no one when missing or null.
     * @returns The newly registered client.
     * @throws Exception (400) if the holder is not valid or does not exist.
     * @throws Exception (409) if the holder depends on another client, or the client cannot join the active natillera:
     * there is none, it is full or its holder does not take part in it.
     */
    public async register(
        name: string,
        phone?: string | null,
        joinActiveNatillera = false,
        holderId?: unknown,
    ): Promise<Client> {
        const client = Client.register(name, phone);
        const id = client.id.toString();
        const holder = ClientApp.holderIdOf(holderId) ?? null;
        if (joinActiveNatillera) {
            await this._queryBus.execute(new EnsureActiveNatilleraAcceptsClientQuery(id, holder));
        }

        if (holder === null) {
            await this._repository.create(client);
        } else {
            // A new client has no dependents, no user and no natilleras yet: only its holder needs a check.
            await this._lockRepository.runExclusive(clientDependencyLockKey(), async () => {
                client.dependOn(await this.getHolderOrFail(holder));
                await this._repository.create(client);
            });
        }
        this._logger.log(`Client ${id} registered.`);

        if (joinActiveNatillera) {
            try {
                await this._commandBus.execute(new AddClientToActiveNatilleraCommand(id));
            } catch (error) {
                // Only when the natillera filled up or finished between the check and now.
                this._logger.warn(`Client ${id} was registered, but could not join the active natillera.`);
                const reason = error instanceof Exception ? error.message : String(error);
                throw new Exception(ClientErrorMessages.registeredWithoutNatillera(id, reason), HttpStatus.CONFLICT);
            }
        }
        return client;
    }

    /**
     * Changes the name, the phone and, if given, the holder of an existing client, validating them through the domain.
     * The holder changes under the client-dependency lock, so the rules between holders and dependents hold: a
     * dependent has no dependents of its own and no user, and takes part only in natilleras its holder takes part in.
     * @param id - The identifier of the client.
     * @param name - The new name of the client.
     * @param phone - The new phone number of the client; a missing or blank phone removes it.
     * @param holderId - The identifier of the client it depends on from now on, or null to depend on no one; the
     * holder does not change when it is missing.
     * @returns The updated client.
     * @throws Exception (404) if the client does not exist.
     * @throws Exception (400) if the holder is not valid, does not exist or is the client itself.
     * @throws Exception (409) if the holder depends on another client, or the client has dependents, is linked to a
     * user or takes part in natilleras its holder does not take part in; each with its code.
     */
    public async update(id: string, name: string, phone?: string | null, holderId?: unknown): Promise<Client> {
        const holder = ClientApp.holderIdOf(holderId);
        if (holder === undefined) {
            const client = await this.getById(id);
            client.update(name, phone);
            await this._repository.update(client);
            this._logger.log(`Client ${id} updated.`);
            return client;
        }

        return this._lockRepository.runExclusive(clientDependencyLockKey(), async () => {
            const client = await this.getById(id);
            client.update(name, phone);
            const changed = !client.dependsOn(holder);
            if (changed) {
                await this.changeHolder(client, holder);
            }

            await this._repository.update(client);
            if (changed) {
                await this._repository.updateHolder(client);
            }
            this._logger.log(
                changed ? `Client ${id} updated, now depending on ${holder ?? 'no one'}.` : `Client ${id} updated.`,
            );
            return client;
        });
    }

    /** Makes a client depend on a holder, or on no one, checking the rules that join other contexts too. */
    private async changeHolder(client: Client, holderId: string | null): Promise<void> {
        if (holderId === null) {
            client.becomeIndependent();
            return;
        }

        client.dependOn(await this.getHolderOrFail(holderId));
        const clientId = client.id.toString();
        const dependents = await this._repository.getDependents(client.id);
        if (dependents.length > 0) {
            throw new Exception(
                ClientErrorMessages.hasDependents(clientId),
                HttpStatus.CONFLICT,
                undefined,
                ClientErrorCodes.hasDependents,
            );
        }

        const users = await this._queryBus.execute<GetLinkedUsersQuery, LinkedUser[]>(
            new GetLinkedUsersQuery([clientId]),
        );
        if (users.length > 0) {
            throw new Exception(
                ClientErrorMessages.linkedToUser(clientId),
                HttpStatus.CONFLICT,
                undefined,
                ClientErrorCodes.linkedToUser,
            );
        }

        const years = await this._queryBus.execute<GetNatilleraYearsMissingHolderQuery, number[]>(
            new GetNatilleraYearsMissingHolderQuery(clientId, holderId),
        );
        if (years.length > 0) {
            throw new Exception(
                ClientErrorMessages.holderNotInNatilleras(clientId, holderId, years),
                HttpStatus.CONFLICT,
                undefined,
                ClientErrorCodes.holderNotInNatilleras,
            );
        }
    }

    private async getHolderOrFail(holderId: string): Promise<Client> {
        const holder = await this._repository.getById(new IdValueObject(holderId));
        if (!holder) {
            throw new Exception(
                ClientErrorMessages.holderNotFound(holderId),
                HttpStatus.BAD_REQUEST,
                undefined,
                ClientErrorCodes.holderNotFound,
            );
        }
        return holder;
    }

    /**
     * The holder asked for: a trimmed identifier, null (or a blank text) for none, or undefined when it was not given.
     * @throws Exception (400) if it is neither a text nor null.
     */
    private static holderIdOf(value: unknown): string | null | undefined {
        if (value === undefined) {
            return undefined;
        }
        if (value === null || (typeof value === 'string' && value.trim() === '')) {
            return null;
        }
        if (typeof value !== 'string') {
            throw new Exception(ClientErrorMessages.invalidHolder(value), HttpStatus.BAD_REQUEST);
        }
        return value.trim();
    }

    /**
     * Finds one page of clients, ordered by name.
     * @param page - The page number, starting at 1.
     * @param pageSize - How many clients each page has.
     * @param filter - What the clients must match.
     * @throws Exception (404) if the natillera to filter by does not exist.
     */
    public async search(
        page: number | undefined,
        pageSize: number | undefined,
        filter: ClientFilter,
    ): Promise<Page<Client>> {
        const pagination = Pagination.create(page, pageSize);

        const text = filter.search?.trim() ?? '';
        if (text.length > MAX_SEARCH_LENGTH) {
            throw new Exception(ClientErrorMessages.invalidSearch(MAX_SEARCH_LENGTH), HttpStatus.BAD_REQUEST);
        }

        let ids: string[] | null = null;
        if (filter.natilleraId !== undefined) {
            ids = await this._queryBus.execute<GetNatilleraClientIdsQuery, string[] | null>(
                new GetNatilleraClientIdsQuery(filter.natilleraId),
            );
            if (ids === null) {
                throw new Exception(ClientErrorMessages.natilleraNotFound(filter.natilleraId), HttpStatus.NOT_FOUND);
            }
        }

        return this._repository.search({ pagination, text: text === '' ? null : text, ids });
    }

    /**
     * Finds a client by its identifier.
     * @param id - The identifier of the client.
     * @throws Exception (404) if the client does not exist.
     */
    public async getById(id: string): Promise<Client> {
        const client = await this._repository.getById(new IdValueObject(id));
        if (!client) {
            throw new Exception(ClientErrorMessages.notFound(id), HttpStatus.NOT_FOUND);
        }
        return client;
    }

    /**
     * Finds the clients that depend on a client.
     * @param holderId - The identifier of the holder.
     * @returns Its dependents, ordered by name.
     */
    public async getDependents(holderId: string): Promise<Client[]> {
        return this._repository.getDependents(new IdValueObject(holderId));
    }

    /**
     * Finds the holders of some clients: the clients they depend on.
     * @param clients - The clients whose holders are needed.
     * @returns The holders, by identifier. Holders among the given clients are not read again.
     */
    public async getHolders(clients: readonly Client[]): Promise<Map<string, Client>> {
        const known = new Map(clients.map((client) => [client.id.toString(), client]));
        const holderIds = new Set(clients.flatMap((client) => client.holderId?.toString() ?? []));
        const missing = [...holderIds].filter((holderId) => !known.has(holderId));
        const read = missing.length === 0 ? [] : await this._repository.getByIds(missing);
        const all = new Map([...known, ...read.map((client): [string, Client] => [client.id.toString(), client])]);
        return new Map(
            [...holderIds].flatMap((holderId) => {
                const holder = all.get(holderId);
                return holder ? [[holderId, holder] as [string, Client]] : [];
            }),
        );
    }

    /**
     * Finds the clients with the given identifiers.
     * @param ids - The identifiers to look for.
     * @returns The clients that exist, ordered by name.
     */
    public async getByIds(ids: readonly string[]): Promise<Client[]> {
        return ids.length === 0 ? [] : this._repository.getByIds(ids);
    }

    /**
     * Finds which of the given identifiers belong to existing clients.
     * @param ids - The identifiers to look for.
     * @returns The identifiers that exist.
     */
    public async getExistingIds(ids: readonly string[]): Promise<string[]> {
        return ids.length === 0 ? [] : this._repository.getExistingIds(ids);
    }
}
