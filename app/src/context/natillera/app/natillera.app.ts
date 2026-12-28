import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { clientDependencyLockKey } from '../../client/app/client-dependency.lock';
import { GetClientDependentsQuery } from '../../client/app/query/get-client-dependents.query';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import type { ClientSummary } from '../../client/app/query/get-clients-by-ids.query';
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
     * @param _queryBus - The query bus used to ask the client context which clients exist and whom they depend on, the
     * contribution context whether a client has contributed, and the raffle context whether a raffle is in progress.
     * @param _lockRepository - Keeps removing a client from running at the same time as recording its contributions,
     * finishing a natillera at the same time as starting one of its raffles, and changing the clients of a natillera at
     * the same time as changing whom they depend on.
     */
    constructor(
        @Inject(NATILLERA_REPOSITORY) private readonly _repository: NatilleraRepository,
        private readonly _queryBus: QueryBus,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Creates the natillera of a year with the clients that take part in it, validating its terms through the domain.
     * The year must not have a natillera yet, every client must exist, every dependent needs its holder among the
     * clients, and an ACTIVE natillera can only be created when no other one is active. The clients are checked and the
     * natillera saved under the client-dependency lock, so no client starts depending on one left out in between.
     * @param year - The year of the natillera.
     * @param terms - The rules the natillera is run by.
     * @param clientIds - The identifiers of the clients that take part in the natillera.
     * @param status - The status of the natillera; ACTIVE when omitted, FINISHED to record a past year.
     * @returns The newly created natillera.
     * @throws Exception (400) if a client does not exist, or a holder is missing (NATILLERA_HOLDER_MISSING).
     */
    public async create(year: number, terms: NatilleraTerms, clientIds: unknown, status?: string): Promise<Natillera> {
        const natillera = Natillera.register(year, terms, clientIds, status);

        const sameYear = await this._repository.getByYear(natillera.year);
        if (sameYear) {
            throw new Exception(NatilleraErrorMessages.yearAlreadyExists(year), HttpStatus.CONFLICT);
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

        const requested = natillera.clientIds.map((clientId) => clientId.toString());
        await this._lockRepository.runExclusive(clientDependencyLockKey(), async () => {
            const clients = await this._queryBus.execute<GetClientsByIdsQuery, ClientSummary[]>(
                new GetClientsByIdsQuery(requested),
            );
            const existing = new Set(clients.map((client) => client.id));
            const missing = requested.filter((clientId) => !existing.has(clientId));
            if (missing.length > 0) {
                throw new Exception(NatilleraErrorMessages.clientsNotFound(missing), HttpStatus.BAD_REQUEST);
            }

            const orphans = clients.flatMap(({ id, holder }) =>
                holder && !existing.has(holder.id) ? [{ clientId: id, holderId: holder.id }] : [],
            );
            if (orphans.length > 0) {
                throw new Exception(
                    NatilleraErrorMessages.holdersMissing(orphans),
                    HttpStatus.BAD_REQUEST,
                    undefined,
                    NatilleraErrorCodes.holderMissing,
                );
            }

            await this._repository.create(natillera);
        });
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
     * nothing. A dependent joins only when its holder takes part in it already. The checks and the save hold the
     * client-dependency lock, so the holder is not removed, nor the holder changed, in between.
     * @param clientId - The identifier of the client.
     * @returns The active natillera, with the client.
     * @throws Exception (404) if the client does not exist.
     * @throws Exception (409) if no natillera is active, it is full or the client's holder does not take part in it
     * (NATILLERA_HOLDER_MISSING).
     */
    public async addClientToActive(clientId: string): Promise<Natillera> {
        return this._lockRepository.runExclusive(clientDependencyLockKey(), async () => {
            const natillera = await this.getActiveOrFail();
            const id = new IdValueObject(clientId);
            if (natillera.hasClient(id)) {
                return natillera;
            }

            const [client] = await this._queryBus.execute<GetClientsByIdsQuery, ClientSummary[]>(
                new GetClientsByIdsQuery([clientId]),
            );
            if (!client) {
                throw new Exception(NatilleraErrorMessages.clientsNotFound([clientId]), HttpStatus.NOT_FOUND);
            }
            this.ensureHolderJoined(natillera, clientId, client.holder?.id ?? null);

            natillera.addClient(id);
            await this._repository.addClient(natillera, id);
            this._logger.log(`Client ${clientId} added to the natillera of ${natillera.year.toNumber()}.`);
            return natillera;
        });
    }

    /**
     * Removes a client from the active natillera. Removing a client that does not take part in it changes nothing.
     * A client that already contributed to it stays, so its contributions are not left out of the natillera, and so
     * does a holder while its dependents take part in it. The checks and the removal hold the client-dependency lock,
     * so no dependent joins nor starts depending on the client in between, and the natillera-client lock, so no
     * contribution of the client is recorded in between.
     * @param clientId - The identifier of the client.
     * @returns The active natillera, without the client.
     * @throws Exception (409) if no natillera is active, the client is its last one, it has contributions or
     * dependents in it (NATILLERA_CLIENT_HAS_DEPENDENTS), or a contribution of the client is being recorded for too
     * long.
     */
    public async removeClientFromActive(clientId: string): Promise<Natillera> {
        return this._lockRepository.runExclusive(clientDependencyLockKey(), () => this.removeFromActive(clientId));
    }

    private async removeFromActive(clientId: string): Promise<Natillera> {
        const natillera = await this.getActiveOrFail();
        const id = new IdValueObject(clientId);
        if (!natillera.hasClient(id)) {
            return natillera;
        }

        const dependents = await this._queryBus.execute<GetClientDependentsQuery, ClientSummary[]>(
            new GetClientDependentsQuery(clientId),
        );
        const joined = dependents.filter((dependent) => natillera.hasClient(new IdValueObject(dependent.id)));
        if (joined.length > 0) {
            throw new Exception(
                NatilleraErrorMessages.clientHasDependents(
                    clientId,
                    joined.map((dependent) => dependent.id),
                    natillera.year.toNumber(),
                ),
                HttpStatus.CONFLICT,
                undefined,
                NatilleraErrorCodes.clientHasDependents,
            );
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
     * @param holderId - The identifier of the client it depends on, or null when it depends on no one.
     * @throws Exception (409) if no natillera is active, the client already takes part in it, it is full or the
     * holder does not take part in it (NATILLERA_HOLDER_MISSING).
     */
    public async ensureActiveAcceptsClient(clientId: string, holderId: string | null = null): Promise<void> {
        const natillera = await this.getActiveOrFail();
        natillera.ensureCanAddClient(new IdValueObject(clientId));
        this.ensureHolderJoined(natillera, clientId, holderId);
    }

    /**
     * Finds the natilleras a client takes part in and a holder does not.
     * @param clientId - The identifier of the client.
     * @param holderId - The identifier of the holder.
     * @returns Their years, from the most recent.
     */
    public async getYearsMissingHolder(clientId: string, holderId: string): Promise<number[]> {
        const client = new IdValueObject(clientId);
        const holder = new IdValueObject(holderId);
        const natilleras = await this._repository.getAll();
        return natilleras
            .filter((natillera) => natillera.hasClient(client) && !natillera.hasClient(holder))
            .map((natillera) => natillera.year.toNumber());
    }

    /**
     * @throws Exception (409, NATILLERA_HOLDER_MISSING) if the client depends on a holder that does not take part in
     * the natillera.
     */
    private ensureHolderJoined(natillera: Natillera, clientId: string, holderId: string | null): void {
        if (holderId !== null && !natillera.hasClient(new IdValueObject(holderId))) {
            throw new Exception(
                NatilleraErrorMessages.holderNotJoined(clientId, holderId, natillera.year.toNumber()),
                HttpStatus.CONFLICT,
                undefined,
                NatilleraErrorCodes.holderMissing,
            );
        }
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
