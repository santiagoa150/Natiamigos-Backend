import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import type { ClientHolder, ClientSummary } from '../../client/app/query/get-clients-by-ids.query';
import { natilleraRafflesLockKey } from '../../natillera/app/natillera-raffles.lock';
import { GetNatilleraSummaryQuery } from '../../natillera/app/query/get-natillera-summary.query';
import type { NatilleraSummary } from '../../natillera/app/query/get-natillera-summary.query';
import { RaffleErrorCodes, RaffleErrorMessages } from '../domain/error/raffle-error.constant';
import { RAFFLE_REPOSITORY } from '../domain/port/raffle.repository';
import type { RaffleRepository } from '../domain/port/raffle.repository';
import { Raffle } from '../domain/raffle';
import type { RafflePlan } from '../domain/raffle';

/** The status of a natillera that still runs, as the natillera context reports it. */
const ACTIVE_NATILLERA = 'ACTIVE';

/**
 * RaffleStart is what is given to start a raffle. The ticket books and the price are copied from the natillera when
 * they are not given. The clients with one ticket less are needed only when the tickets do not split evenly among the
 * clients of the natillera.
 */
export interface RaffleStart {
    readonly startDate: unknown;
    readonly drawDate: unknown;
    readonly ticketBooks?: unknown;
    readonly ticketPrice?: unknown;
    readonly shortClientIds?: unknown;
}

/**
 * RaffleDetailParticipant is a client that takes part in a raffle, with its name, to show it.
 */
export interface RaffleDetailParticipant {
    readonly clientId: string;
    /** The name of the client; null if the client context no longer knows it. */
    readonly name: string | null;
    /** The client it depends on, or null when it depends on no one (or the client context no longer knows it). */
    readonly holder: ClientHolder | null;
    readonly tickets: number;
}

/**
 * RaffleDetail is a raffle with its participants, ordered by name with each dependent right below its holder.
 */
export interface RaffleDetail {
    readonly raffle: Raffle;
    readonly participants: RaffleDetailParticipant[];
}

/**
 * RaffleApp orchestrates the raffle use cases.
 */
@Injectable()
export class RaffleApp {
    private readonly _logger = new Logger(RaffleApp.name);

    /**
     * @param _repository - The repository used to persist and query raffles.
     * @param _queryBus - The query bus used to ask the natillera context about its natilleras and their clients, and
     * the client context about the names of the clients.
     * @param _lockRepository - Keeps starting a raffle from running at the same time as finishing its natillera.
     */
    constructor(
        @Inject(RAFFLE_REPOSITORY) private readonly _repository: RaffleRepository,
        private readonly _queryBus: QueryBus,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Finds the raffles of a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @returns Its raffles, from the latest to start to the earliest.
     * @throws Exception (404) if the natillera does not exist.
     */
    public async getByNatillera(natilleraId: string): Promise<Raffle[]> {
        await this.getNatilleraOrFail(natilleraId);
        return this._repository.getByNatillera(new IdValueObject(natilleraId));
    }

    /**
     * Finds a raffle of a natillera with its participants and their names.
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @returns The raffle and its participants, ordered by name.
     * @throws Exception (404) if the raffle does not exist in the natillera.
     */
    public async getDetail(natilleraId: string, raffleId: string): Promise<RaffleDetail> {
        const raffle = await this.getRaffleOrFail(natilleraId, raffleId);
        const participants = raffle.distribution.participants;
        const clients = await this._queryBus.execute<GetClientsByIdsQuery, ClientSummary[]>(
            new GetClientsByIdsQuery(participants.map((participant) => participant.clientId.toString())),
        );
        const tickets = new Map(
            participants.map((participant) => [participant.clientId.toString(), participant.tickets.toNumber()]),
        );
        const named: RaffleDetailParticipant[] = clients.flatMap((client) => {
            const count = tickets.get(client.id);
            if (count === undefined) {
                return [];
            }
            tickets.delete(client.id);
            return [{ clientId: client.id, name: client.name, holder: client.holder, tickets: count }];
        });
        const unnamed = [...tickets].map(([clientId, count]) => ({
            clientId,
            name: null,
            holder: null,
            tickets: count,
        }));
        return { raffle, participants: [...named, ...unnamed] };
    }

    /**
     * Starts a raffle in a natillera, copying from it the ticket books and the price that are not given, and splitting
     * its tickets among the clients the natillera has now. The checks and the save hold the natillera-raffles lock, so
     * the natillera is not finished in between.
     * @param natilleraId - The identifier of the natillera.
     * @param start - When the raffle runs, optionally how many tickets it sells and at what price, and who sells one
     * ticket less when they do not split evenly.
     * @param userId - The identifier of the user starting it.
     * @returns The raffle, SELECTING_NUMBERS.
     * @throws Exception (400) if the plan is not valid or its tickets cannot be split as given.
     * @throws Exception (404) if the natillera does not exist.
     * @throws Exception (409) if the natillera is finished, another raffle is open, or the natillera is being finished
     * for too long; each with its code.
     */
    public async start(natilleraId: string, start: RaffleStart, userId: string): Promise<Raffle> {
        const raffle = await this._lockRepository.runExclusive(natilleraRafflesLockKey(natilleraId), async () => {
            const natillera = await this.getNatilleraOrFail(natilleraId);
            if (natillera.status !== ACTIVE_NATILLERA) {
                throw new Exception(
                    RaffleErrorMessages.natilleraFinished(natillera.year),
                    HttpStatus.CONFLICT,
                    undefined,
                    RaffleErrorCodes.natilleraFinished,
                );
            }

            const plan: RafflePlan = {
                startDate: start.startDate,
                drawDate: start.drawDate,
                ticketBooks: start.ticketBooks ?? natillera.ticketBooksPerRaffle,
                ticketPrice: start.ticketPrice ?? natillera.ticketPrice,
                shortClientIds: start.shortClientIds,
            };
            const started = Raffle.start(natilleraId, plan, natillera.clientIds, userId);

            const open = await this._repository.getOpen();
            if (open || !(await this._repository.create(started))) {
                throw RaffleApp.raffleInProgress();
            }
            return started;
        });
        this._logger.log(
            `Raffle ${raffle.id.toString()} started in natillera ${natilleraId} by user ${userId}, drawn on ` +
                `${raffle.drawDate.toString()}, with ${raffle.distribution.participants.length} clients.`,
        );
        return raffle;
    }

    /**
     * Closes the selection of numbers of a raffle of a natillera: it goes IN_PROGRESS. Every number of every ticket book
     * must be assigned to a client first. When the raffle changes in between, it is read again to say why.
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @param userId - The identifier of the user closing it.
     * @returns The raffle, IN_PROGRESS.
     * @throws Exception (404) if the raffle does not exist in the natillera.
     * @throws Exception (409) if the raffle no longer selects numbers or some of its numbers are not assigned yet, with
     * the code of why.
     */
    public async closeSelection(natilleraId: string, raffleId: string, userId: string): Promise<Raffle> {
        const raffle = await this.getRaffleOrFail(natilleraId, raffleId);
        raffle.closeSelection(userId);
        if (!(await this._repository.closeSelection(raffle))) {
            (await this.getRaffleOrFail(natilleraId, raffleId)).closeSelection(userId);
            throw new Exception(
                RaffleErrorMessages.selectionClosed(raffleId),
                HttpStatus.CONFLICT,
                undefined,
                RaffleErrorCodes.selectionClosed,
            );
        }
        this._logger.log(
            `Selection of numbers of raffle ${raffleId} of natillera ${natilleraId} closed by user ${userId}.`,
        );
        return raffle;
    }

    /**
     * Finishes a raffle of a natillera, recording what it earned.
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @param profit - What the raffle earned, in pesos.
     * @param userId - The identifier of the user finishing it.
     * @returns The raffle, FINISHED.
     * @throws Exception (400) if the profit is not valid.
     * @throws Exception (404) if the raffle does not exist in the natillera.
     * @throws Exception (409) if the raffle is not in progress, with the code of why: it still selects numbers, or it is
     * already finished.
     */
    public async finish(natilleraId: string, raffleId: string, profit: unknown, userId: string): Promise<Raffle> {
        const raffle = await this.getRaffleOrFail(natilleraId, raffleId);

        raffle.finish(profit, userId);
        if (!(await this._repository.finish(raffle))) {
            throw new Exception(
                RaffleErrorMessages.alreadyFinished(raffleId),
                HttpStatus.CONFLICT,
                undefined,
                RaffleErrorCodes.raffleFinished,
            );
        }
        this._logger.log(
            `Raffle ${raffleId} of natillera ${natilleraId} finished by user ${userId} with a profit of ` +
                `${raffle.profit?.toNumber()}.`,
        );
        return raffle;
    }

    /**
     * Whether a natillera has an open raffle: one that selects numbers or is in progress.
     * @param natilleraId - The identifier of the natillera.
     */
    public async hasOpen(natilleraId: string): Promise<boolean> {
        return this._repository.existsOpen(new IdValueObject(natilleraId));
    }

    private async getRaffleOrFail(natilleraId: string, raffleId: string): Promise<Raffle> {
        const raffle = await this._repository.getById(new IdValueObject(raffleId));
        if (!raffle || raffle.natilleraId.toString() !== natilleraId) {
            throw new Exception(RaffleErrorMessages.notFound(raffleId), HttpStatus.NOT_FOUND);
        }
        return raffle;
    }

    private async getNatilleraOrFail(natilleraId: string): Promise<NatilleraSummary> {
        const natillera = await this._queryBus.execute<GetNatilleraSummaryQuery, NatilleraSummary | null>(
            new GetNatilleraSummaryQuery(natilleraId),
        );
        if (!natillera) {
            throw new Exception(RaffleErrorMessages.natilleraNotFound(natilleraId), HttpStatus.NOT_FOUND);
        }
        return natillera;
    }

    private static raffleInProgress(): Exception {
        return new Exception(
            RaffleErrorMessages.raffleInProgress(),
            HttpStatus.CONFLICT,
            undefined,
            RaffleErrorCodes.raffleInProgress,
        );
    }
}
