import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { DateValueObject } from '@shared/domain/value-object/date.value-object';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { RaffleErrorCodes, RaffleErrorMessages } from './error/raffle-error.constant';
import { RaffleDistribution } from './raffle-distribution';
import type { RaffleDistributionData } from './raffle-distribution';
import {
    AssignedTicketsValueObject,
    RaffleProfitValueObject,
    TicketBooksValueObject,
    TicketPriceValueObject,
} from './value-object/raffle-amounts.value-object';
import { RaffleDateValueObject } from './value-object/raffle-date.value-object';
import { RaffleStatusValueObject } from './value-object/raffle-status.value-object';

/** Every ticket book (talonario) has 100 tickets, numbered from 00 to 99. */
export const TICKETS_PER_BOOK = 100;

/**
 * RafflePlan is what is decided when a raffle starts: when it runs and how many tickets it sells, at what price.
 */
export interface RafflePlan {
    /** The day the raffle starts, as YYYY-MM-DD. */
    readonly startDate: unknown;
    /** The day the raffle is drawn, as YYYY-MM-DD; not before the start date. */
    readonly drawDate: unknown;
    /** How many ticket books of 100 tickets the raffle sells. */
    readonly ticketBooks: unknown;
    /** The price of each ticket, in Colombian pesos. */
    readonly ticketPrice: unknown;
    /**
     * The identifiers of the clients that sell one ticket less, when the tickets do not split evenly among the clients
     * of the natillera: exactly as many as needed.
     */
    readonly shortClientIds?: unknown;
}

/**
 * RaffleData is a raffle as it is stored.
 */
export interface RaffleData {
    readonly id: string;
    readonly natilleraId: string;
    readonly startDate: string;
    readonly drawDate: string;
    readonly status: string;
    readonly ticketBooks: number;
    readonly ticketPrice: number;
    readonly distribution: RaffleDistributionData;
    /** How many of its tickets already have their number assigned to a client. */
    readonly assignedTickets: number;
    readonly profit: number | null;
    readonly createdAt: Date;
    readonly createdBy: string;
    readonly selectionClosedAt: Date | null;
    readonly selectionClosedBy: string | null;
    readonly finishedAt: Date | null;
    readonly finishedBy: string | null;
}

/**
 * Raffle is a sale of tickets (boletas) a natillera runs to earn money: it sells some ticket books of 100 tickets each,
 * numbered 00 to 99, pays a prize and keeps the rest as profit. Its tickets are split among the clients of the
 * natillera when it starts ({@link RaffleDistribution}). It is SELECTING_NUMBERS from when it starts, while the clients
 * choose their numbers, until someone closes the selection, which needs every number of every ticket book assigned to a
 * client; then IN_PROGRESS until someone finishes it, which records
 * its profit. It never moves by itself, not even after its draw date. Only one raffle can be open (not finished) at a
 * time. The natillera is referenced by its identifier, owned by the natillera context; the ticket books and the price
 * are copied from it when the raffle starts, and can be changed then.
 */
export class Raffle {
    /**
     * @param _id - The unique identifier of the raffle.
     * @param _natilleraId - The identifier of the natillera that runs it.
     * @param _startDate - The day it starts.
     * @param _drawDate - The day it is drawn.
     * @param _status - Whether it is SELECTING_NUMBERS, IN_PROGRESS or FINISHED.
     * @param _ticketBooks - How many ticket books it sells.
     * @param _ticketPrice - The price of each ticket.
     * @param _distribution - How its tickets are split among its clients.
     * @param _assignedTickets - How many of its tickets already have their number assigned to a client.
     * @param _profit - What it earned; null until it is finished.
     * @param _createdAt - When it was started.
     * @param _createdBy - The identifier of the user that started it.
     * @param _selectionClosedAt - When its selection of numbers was closed; null until then.
     * @param _selectionClosedBy - The identifier of the user that closed its selection; null until then.
     * @param _finishedAt - When it was finished; null until then.
     * @param _finishedBy - The identifier of the user that finished it; null until then.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _natilleraId: IdValueObject,
        private readonly _startDate: RaffleDateValueObject,
        private readonly _drawDate: RaffleDateValueObject,
        private _status: RaffleStatusValueObject,
        private readonly _ticketBooks: TicketBooksValueObject,
        private readonly _ticketPrice: TicketPriceValueObject,
        private readonly _distribution: RaffleDistribution,
        private readonly _assignedTickets: AssignedTicketsValueObject,
        private _profit: RaffleProfitValueObject | null,
        private readonly _createdAt: DateValueObject,
        private readonly _createdBy: IdValueObject,
        private _selectionClosedAt: DateValueObject | null,
        private _selectionClosedBy: IdValueObject | null,
        private _finishedAt: DateValueObject | null,
        private _finishedBy: IdValueObject | null,
    ) {}

    /**
     * Creates a Raffle instance from existing data.
     */
    public static create(data: RaffleData): Raffle {
        const ticketBooks = TicketBooksValueObject.create(data.ticketBooks);
        return new Raffle(
            new IdValueObject(data.id),
            new IdValueObject(data.natilleraId),
            RaffleDateValueObject.create(data.startDate, 'start date'),
            RaffleDateValueObject.create(data.drawDate, 'draw date'),
            RaffleStatusValueObject.create(data.status),
            ticketBooks,
            TicketPriceValueObject.create(data.ticketPrice),
            RaffleDistribution.create(data.distribution),
            AssignedTicketsValueObject.create(data.assignedTickets, ticketBooks.toNumber() * TICKETS_PER_BOOK),
            data.profit === null ? null : RaffleProfitValueObject.create(data.profit),
            DateValueObject.create(data.createdAt),
            new IdValueObject(data.createdBy),
            data.selectionClosedAt === null ? null : DateValueObject.create(data.selectionClosedAt),
            data.selectionClosedBy === null ? null : new IdValueObject(data.selectionClosedBy),
            data.finishedAt === null ? null : DateValueObject.create(data.finishedAt),
            data.finishedBy === null ? null : new IdValueObject(data.finishedBy),
        );
    }

    /**
     * Starts a raffle of a natillera, generating its identifier and splitting its tickets among the clients of the
     * natillera. It is SELECTING_NUMBERS, with no number assigned yet.
     * @param natilleraId - The identifier of the natillera that runs it.
     * @param plan - When it runs, how many tickets it sells, at what price, and who sells one less.
     * @param clientIds - The identifiers of the clients of the natillera, who take part in it.
     * @param userId - The identifier of the user starting it.
     * @param at - When it is started; now by default.
     * @throws Exception (400) if the plan is not valid or its tickets cannot be split as given.
     */
    public static start(
        natilleraId: string,
        plan: RafflePlan,
        clientIds: readonly string[],
        userId: string,
        at = new Date(),
    ): Raffle {
        const startDate = RaffleDateValueObject.create(plan.startDate, 'start date');
        const drawDate = RaffleDateValueObject.create(plan.drawDate, 'draw date');
        if (drawDate.isBefore(startDate)) {
            throw new Exception(
                RaffleErrorMessages.drawBeforeStart(startDate.toString(), drawDate.toString()),
                HttpStatus.BAD_REQUEST,
            );
        }
        const ticketBooks = TicketBooksValueObject.create(plan.ticketBooks);
        const ticketPrice = TicketPriceValueObject.create(plan.ticketPrice);
        const distribution = RaffleDistribution.split(
            ticketBooks.toNumber() * TICKETS_PER_BOOK,
            clientIds,
            plan.shortClientIds,
        );
        return new Raffle(
            IdValueObject.generate(),
            new IdValueObject(natilleraId),
            startDate,
            drawDate,
            RaffleStatusValueObject.createSelectingNumbers(),
            ticketBooks,
            ticketPrice,
            distribution,
            AssignedTicketsValueObject.create(0, 0),
            null,
            DateValueObject.create(at),
            new IdValueObject(userId),
            null,
            null,
            null,
            null,
        );
    }

    /**
     * Closes the selection of numbers of the raffle: it goes IN_PROGRESS. Every number of every ticket book must be
     * assigned to a client first.
     * @param userId - The identifier of the user closing it.
     * @param at - When it is closed; now by default.
     * @throws Exception (409) if the raffle no longer selects numbers or some of its numbers are not assigned yet, with
     * the code of why: its selection is already closed, it is finished, or its numbers are pending.
     */
    public closeSelection(userId: string, at = new Date()): void {
        if (this._status.isFinished()) {
            throw this.finishedError();
        }
        if (!this._status.isSelectingNumbers()) {
            throw new Exception(
                RaffleErrorMessages.selectionClosed(this._id.toString()),
                HttpStatus.CONFLICT,
                undefined,
                RaffleErrorCodes.selectionClosed,
            );
        }
        if (this.pendingTickets > 0) {
            throw new Exception(
                RaffleErrorMessages.numbersPending(this._id.toString(), this._assignedTickets.toNumber(), this.tickets),
                HttpStatus.CONFLICT,
                undefined,
                RaffleErrorCodes.numbersPending,
            );
        }
        this._status = RaffleStatusValueObject.createInProgress();
        this._selectionClosedAt = DateValueObject.create(at);
        this._selectionClosedBy = new IdValueObject(userId);
    }

    /**
     * Finishes the raffle, recording what it earned.
     * @param profit - What the raffle earned, in pesos: from 0 to what it collects.
     * @param userId - The identifier of the user finishing it.
     * @param at - When it is finished; now by default.
     * @throws Exception (409) if the raffle is not in progress, with the code of why: it still selects numbers, or it is
     * already finished.
     * @throws Exception (400) if the profit is not valid.
     */
    public finish(profit: unknown, userId: string, at = new Date()): void {
        if (this._status.isSelectingNumbers()) {
            throw new Exception(
                RaffleErrorMessages.stillSelectingNumbers(this._id.toString()),
                HttpStatus.CONFLICT,
                undefined,
                RaffleErrorCodes.raffleSelectingNumbers,
            );
        }
        if (!this._status.isInProgress()) {
            throw this.finishedError();
        }
        this._profit = RaffleProfitValueObject.create(profit, this.collected);
        this._status = RaffleStatusValueObject.createFinished();
        this._finishedAt = DateValueObject.create(at);
        this._finishedBy = new IdValueObject(userId);
    }

    private finishedError(): Exception {
        return new Exception(
            RaffleErrorMessages.alreadyFinished(this._id.toString()),
            HttpStatus.CONFLICT,
            undefined,
            RaffleErrorCodes.raffleFinished,
        );
    }

    /**
     * How many tickets the raffle sells.
     */
    get tickets(): number {
        return this._ticketBooks.toNumber() * TICKETS_PER_BOOK;
    }

    /**
     * How many tickets of the raffle do not have their number assigned to a client yet.
     */
    get pendingTickets(): number {
        return this.tickets - this._assignedTickets.toNumber();
    }

    /**
     * What the raffle collects when every ticket is sold, in pesos.
     */
    get collected(): number {
        return this.tickets * this._ticketPrice.toNumber();
    }

    get id(): IdValueObject {
        return this._id;
    }

    get natilleraId(): IdValueObject {
        return this._natilleraId;
    }

    get startDate(): RaffleDateValueObject {
        return this._startDate;
    }

    get drawDate(): RaffleDateValueObject {
        return this._drawDate;
    }

    get status(): RaffleStatusValueObject {
        return this._status;
    }

    get ticketBooks(): TicketBooksValueObject {
        return this._ticketBooks;
    }

    get ticketPrice(): TicketPriceValueObject {
        return this._ticketPrice;
    }

    get distribution(): RaffleDistribution {
        return this._distribution;
    }

    get assignedTickets(): AssignedTicketsValueObject {
        return this._assignedTickets;
    }

    get profit(): RaffleProfitValueObject | null {
        return this._profit;
    }

    get createdAt(): DateValueObject {
        return this._createdAt;
    }

    get createdBy(): IdValueObject {
        return this._createdBy;
    }

    get selectionClosedAt(): DateValueObject | null {
        return this._selectionClosedAt;
    }

    get selectionClosedBy(): IdValueObject | null {
        return this._selectionClosedBy;
    }

    get finishedAt(): DateValueObject | null {
        return this._finishedAt;
    }

    get finishedBy(): IdValueObject | null {
        return this._finishedBy;
    }
}
