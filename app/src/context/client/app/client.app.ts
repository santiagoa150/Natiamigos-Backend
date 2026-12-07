import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { Pagination } from '@shared/domain/pagination/pagination';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import type { Page } from '@shared/domain/pagination/pagination';
import { AddClientToActiveNatilleraCommand } from '../../natillera/app/command/add-client-to-active-natillera.command';
import { EnsureActiveNatilleraAcceptsClientQuery } from '../../natillera/app/query/ensure-active-natillera-accepts-client.query';
import { GetNatilleraClientIdsQuery } from '../../natillera/app/query/get-natillera-client-ids.query';
import { Client } from '../domain/client';
import { ClientErrorMessages } from '../domain/error/client-error.constant';
import { CLIENT_REPOSITORY } from '../domain/port/client.repository';
import type { ClientRepository } from '../domain/port/client.repository';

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
     * @param _queryBus - The query bus used to ask the natillera context about its natilleras and their clients.
     * @param _commandBus - The command bus used to add clients to the active natillera.
     */
    constructor(
        @Inject(CLIENT_REPOSITORY) private readonly _repository: ClientRepository,
        private readonly _queryBus: QueryBus,
        private readonly _commandBus: CommandBus,
    ) {}

    /**
     * Registers a new client, validating its data through the domain and, if asked, adds it to the active natillera.
     * The natillera is checked before the client is saved, so a client that cannot join it is not registered.
     * @param name - The name of the client.
     * @param phone - The phone number of the client; optional.
     * @param joinActiveNatillera - Whether the client also joins the active natillera.
     * @returns The newly registered client.
     * @throws Exception (409) if the client cannot join the active natillera: there is none or it is full.
     */
    public async register(name: string, phone?: string | null, joinActiveNatillera = false): Promise<Client> {
        const client = Client.register(name, phone);
        const id = client.id.toString();
        if (joinActiveNatillera) {
            await this._queryBus.execute(new EnsureActiveNatilleraAcceptsClientQuery(id));
        }

        await this._repository.create(client);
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
     * Changes the name and the phone of an existing client, validating them through the domain.
     * @param id - The identifier of the client.
     * @param name - The new name of the client.
     * @param phone - The new phone number of the client; a missing or blank phone removes it.
     * @returns The updated client.
     * @throws Exception (404) if the client does not exist.
     */
    public async update(id: string, name: string, phone?: string | null): Promise<Client> {
        const client = await this._repository.getById(new IdValueObject(id));
        if (!client) {
            throw new Exception(ClientErrorMessages.notFound(id), HttpStatus.NOT_FOUND);
        }

        client.update(name, phone);
        await this._repository.update(client);
        this._logger.log(`Client ${id} updated.`);
        return client;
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
