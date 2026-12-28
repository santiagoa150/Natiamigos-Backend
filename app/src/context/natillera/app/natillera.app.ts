import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { GetExistingClientIdsQuery } from '../../client/app/query/get-existing-client-ids.query';
import { ClientHasContributionsQuery } from '../../contribution/app/query/client-has-contributions.query';
import { NatilleraHasOpenRaffleQuery } from '../../raffle/app/query/natillera-has-open-raffle.query';
import { Natillera } from '../domain/natillera';
import type { NatilleraTerms } from '../domain/natillera';
import { NatilleraErrorCodes, NatilleraErrorMessages } from '../domain/error/natillera-error.constant';
import { NATILLERA_REPOSITORY } from '../domain/port/natillera.repository';
import type { NatilleraRepository } from '../domain/port/natillera.repository';
import { NatilleraYearValueObject } from '../domain/value-object/natillera-year.value-object';
import type { NatilleraSummary } from './query/get-natillera-summary.query';
import { natilleraClientLockKey } from './natillera-client.lock';
import { natilleraRafflesLockKey } from './natillera-raffles.lock';

/**
 * NatilleraApp orchestrates the natillera use cases.
 */
@Injectable()
export class NatilleraApp {
    private readonly _logger = new Logger(NatilleraApp.name);

    /**
     * @param _repository - The repository used to persist and query natilleras.
     * @param _queryBus - The query bus used to ask the client context which clients exist, the contribution context
     * whether a client has contributed, and the raffle context whether a raffle is in progress.
     * @param _lockRepository - Keeps removing a client from running at the same time as recording its contributions,
     * and finishing a natillera at the same time as starting one of its raffles.
     */
    constructor(
        @Inject(NATILLERA_REPOSITORY) private readonly _repository: NatilleraRepository,
        private readonly _queryBus: QueryBus,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Creates the natillera of a year with the clients that take part in it, validating its terms through the domain.
     * The year must not have a natillera yet, every client must exist, and an ACTIVE natillera can only be created
     * when no other one is active.
     * @param year - The year of the natillera.
     * @param terms - The rules the natillera is run by.
     * @param clientIds - The identifiers of the clients that take part in the natillera.
     * @param status - The status of the natillera; ACTIVE when omitted, FINISHED to record a past year.
     * @returns The newly created natillera.
     */
    public async create(year: number, terms: NatilleraTerms, clientIds: unknown, status?: string): Promise<Natillera> {
        const natillera = Natillera.register(year, terms, clientIds, status);

        const sameYear = await this._repository.getByYear(natillera.year);
        if (sameYear) {
            throw new Exception(NatilleraErrorMessages.yearAlreadyExists(year), HttpStatus.CONFLICT);
        }

        const requested = natillera.clientIds.map((clientId) => clientId.toString());
        const existing = new Set(
            await this._queryBus.execute<GetExistingClientIdsQuery, string[]>(new GetExistingClientIdsQuery(requested)),
        );
        const missing = requested.filter((clientId) => !existing.has(clientId));
        if (missing.length > 0) {
            throw new Exception(NatilleraErrorMessages.clientsNotFound(missing), HttpStatus.BAD_REQUEST);
        }

        if (natillera.status.isActive()) {
            const active = await this._repository.getActive();
            if (active) {
                throw new Exception(
                    NatilleraErrorMessages.activeAlreadyExists(active.year.toNumber()),
                    HttpStatus.CONFLICT,
                );
            }
        }

        await this._repository.create(natillera);
        this._logger.log(
            `Natillera of ${year} created with status ${natillera.status.toString()} and ${requested.length} clients.`,
        );
        return natillera;
    }

    /**
     * Finishes the natillera of a year. The check that none of its raffles is open and the update hold the
     * natillera-raffles lock, so no raffle starts in between.
     * @param year - The year of the natillera.
     * @returns The finished natillera.
     * @throws Exception (404) if the natillera does not exist.
     * @throws Exception (409) if it is already finished, one of its raffles is open (not finished), or a raffle is being
     * started in it for too long.
     */
    public async finish(year: number): Promise<Natillera> {
        const natillera = await this._repository.getByYear(NatilleraYearValueObject.create(year));
        if (!natillera) {
            throw new Exception(NatilleraErrorMessages.notFound(year), HttpStatus.NOT_FOUND);
        }

        const natilleraId = natillera.id.toString();
        await this._lockRepository.runExclusive(natilleraRafflesLockKey(natilleraId), async () => {
            natillera.finish();
            const raffleOpen = await this._queryBus.execute<NatilleraHasOpenRaffleQuery, boolean>(
                new NatilleraHasOpenRaffleQuery(natilleraId),
            );
            if (raffleOpen) {
                throw new Exception(
                    NatilleraErrorMessages.raffleInProgress(year),
                    HttpStatus.CONFLICT,
                    undefined,
                    NatilleraErrorCodes.raffleInProgress,
                );
            }
            await this._repository.update(natillera);
        });
        this._logger.log(`Natillera of ${year} finished.`);
        return natillera;
    }

    /**
     * Adds a client to the active natillera, if it is not full. Adding a client that already takes part in it changes
     * nothing.
     * @param clientId - The identifier of the client.
     * @returns The active natillera, with the client.
     * @throws Exception (404) if the client does not exist.
     * @throws Exception (409) if no natillera is active or it is full.
     */
    public async addClientToActive(clientId: string): Promise<Natillera> {
        const natillera = await this.getActiveOrFail();
        const id = new IdValueObject(clientId);
        if (natillera.hasClient(id)) {
            return natillera;
        }

        const existing = await this._queryBus.execute<GetExistingClientIdsQuery, string[]>(
            new GetExistingClientIdsQuery([clientId]),
        );
        if (!existing.includes(clientId)) {
            throw new Exception(NatilleraErrorMessages.clientsNotFound([clientId]), HttpStatus.NOT_FOUND);
        }

        natillera.addClient(id);
        await this._repository.addClient(natillera, id);
        this._logger.log(`Client ${clientId} added to the natillera of ${natillera.year.toNumber()}.`);
        return natillera;
    }

    /**
     * Removes a client from the active natillera. Removing a client that does not take part in it changes nothing.
     * A client that already contributed to it stays, so its contributions are not left out of the natillera. The check
     * and the removal hold the natillera-client lock, so no contribution of the client is recorded in between.
     * @param clientId - The identifier of the client.
     * @returns The active natillera, without the client.
     * @throws Exception (409) if no natillera is active, the client is its last one or it has contributions, or a
     * contribution of the client is being recorded for too long.
     */
    public async removeClientFromActive(clientId: string): Promise<Natillera> {
        const natillera = await this.getActiveOrFail();
        const id = new IdValueObject(clientId);
        if (!natillera.hasClient(id)) {
            return natillera;
        }

        const natilleraId = natillera.id.toString();
        await this._lockRepository.runExclusive(natilleraClientLockKey(natilleraId, clientId), async () => {
            const hasContributions = await this._queryBus.execute<ClientHasContributionsQuery, boolean>(
                new ClientHasContributionsQuery(natilleraId, clientId),
            );
            if (hasContributions) {
                throw new Exception(
                    NatilleraErrorMessages.clientHasContributions(clientId, natillera.year.toNumber()),
                    HttpStatus.CONFLICT,
                    undefined,
                    NatilleraErrorCodes.clientHasContributions,
                );
            }

            natillera.removeClient(id);
            await this._repository.removeClient(natillera, id);
        });
        this._logger.log(`Client ${clientId} removed from the natillera of ${natillera.year.toNumber()}.`);
        return natillera;
    }

    /**
     * Checks that a client could join the active natillera now, before it is registered.
     * @param clientId - The identifier the client has, or will have.
     * @throws Exception (409) if no natillera is active, the client already takes part in it or it is full.
     */
    public async ensureActiveAcceptsClient(clientId: string): Promise<void> {
        const natillera = await this.getActiveOrFail();
        natillera.ensureCanAddClient(new IdValueObject(clientId));
    }

    /**
     * Checks that the contributions of a client to a natillera can be recorded or changed.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @throws Exception (404) if the natillera does not exist.
     * @throws Exception (409) if the natillera is finished or the client does not take part in it.
     */
    public async ensureAcceptsContribution(natilleraId: string, clientId: string): Promise<void> {
        const natillera = await this._repository.getById(new IdValueObject(natilleraId));
        if (!natillera) {
            throw new Exception(NatilleraErrorMessages.notFoundById(natilleraId), HttpStatus.NOT_FOUND);
        }
        natillera.ensureAcceptsContributionsFrom(new IdValueObject(clientId));
    }

    private async getActiveOrFail(): Promise<Natillera> {
        const natillera = await this._repository.getActive();
        if (!natillera) {
            throw new Exception(NatilleraErrorMessages.noActive(), HttpStatus.CONFLICT);
        }
        return natillera;
    }

    /**
     * Finds the clients that take part in a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @returns The identifiers of its clients, or null if the natillera does not exist.
     */
    public async getClientIds(natilleraId: string): Promise<string[] | null> {
        const natillera = await this._repository.getById(new IdValueObject(natilleraId));
        return natillera ? natillera.clientIds.map((clientId) => clientId.toString()) : null;
    }

    /**
     * Finds the summary of a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @returns The summary, or null if the natillera does not exist.
     */
    public async getSummary(natilleraId: string): Promise<NatilleraSummary | null> {
        const natillera = await this._repository.getById(new IdValueObject(natilleraId));
        return natillera ? this.summarize(natillera) : null;
    }

    /**
     * Finds the summary of the active natillera.
     * @returns The summary, or null if no natillera is active.
     */
    public async getActiveSummary(): Promise<NatilleraSummary | null> {
        const natillera = await this._repository.getActive();
        return natillera ? this.summarize(natillera) : null;
    }

    private summarize(natillera: Natillera): NatilleraSummary {
        return {
            id: natillera.id.toString(),
            year: natillera.year.toNumber(),
            status: natillera.status.toString(),
            minimumMonthlyContribution: natillera.minimumMonthlyContribution.toNumber(),
            ticketBooksPerRaffle: natillera.ticketBooksPerRaffle.toNumber(),
            ticketPrice: natillera.ticketPrice.toNumber(),
            clientIds: natillera.clientIds.map((clientId) => clientId.toString()),
        };
    }

    /**
     * Finds every natillera.
     * @returns The natilleras, from the most recent year to the oldest.
     */
    public async getAll(): Promise<Natillera[]> {
        return this._repository.getAll();
    }
}
