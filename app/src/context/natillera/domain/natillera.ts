import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { NatilleraErrorMessages } from './error/natillera-error.constant';
import { ClientLimitValueObject } from './value-object/client-limit.value-object';
import { NatilleraStatusValueObject } from './value-object/natillera-status.value-object';
import { NatilleraYearValueObject } from './value-object/natillera-year.value-object';
import { PercentageValueObject } from './value-object/percentage.value-object';
import { MoneyValueObject } from './value-object/money.value-object';
import { PenaltyFreeDaysValueObject } from './value-object/penalty-free-days.value-object';
import { TicketBookCountValueObject } from './value-object/ticket-book-count.value-object';
import { TicketPriceValueObject } from './value-object/ticket-price.value-object';

/**
 * NatilleraTerms are the rules a natillera is run by during its year.
 */
export interface NatilleraTerms {
    /** The fixed fee charged for running the natillera, in Colombian pesos. */
    readonly managementFee: number;
    /** The minimum contribution each member pays every month, in Colombian pesos. */
    readonly minimumMonthlyContribution: number;
    /** The days a member has to pay the monthly contribution before being fined. */
    readonly penaltyFreeDays: number;
    /** The fine charged for each week a contribution is late, in Colombian pesos. */
    readonly latePenaltyPerWeek: number;
    /** The interest charged on loans, as a monthly percentage (0 to 100). */
    readonly loanInterestPercentage: number;
    /** The most clients the natillera can have. */
    readonly clientLimit: number;
    /** How many ticket books (talonarios) of 100 tickets each are sold in every raffle. */
    readonly ticketBooksPerRaffle: number;
    /** The price of each raffle ticket (boleta), in Colombian pesos. */
    readonly ticketPrice: number;
}

/**
 * Natillera is a savings group that runs for one year: every year a new natillera starts, with its own terms and the
 * clients that take part in it (at least one and at most its client limit). It is ACTIVE while its year runs, when its
 * clients and their contributions can still change, and FINISHED once closed; only one natillera can be active at a
 * time.
 */
export class Natillera {
    /**
     * @param _id - The unique identifier of the natillera.
     * @param _year - The year the natillera runs; there is one natillera per year.
     * @param _status - Whether the natillera is ACTIVE or FINISHED.
     * @param _managementFee - The fixed fee charged for running the natillera.
     * @param _minimumMonthlyContribution - The minimum contribution each member pays every month.
     * @param _penaltyFreeDays - The days a member has to pay the monthly contribution before being fined.
     * @param _latePenaltyPerWeek - The fine charged for each week a contribution is late.
     * @param _loanInterestPercentage - The interest charged on loans, as a monthly percentage.
     * @param _clientLimit - The most clients the natillera can have.
     * @param _ticketBooksPerRaffle - How many ticket books are sold in every raffle.
     * @param _ticketPrice - The price of each raffle ticket.
     * @param _clientIds - The identifiers of the clients that take part in the natillera.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _year: NatilleraYearValueObject,
        private _status: NatilleraStatusValueObject,
        private readonly _managementFee: MoneyValueObject,
        private readonly _minimumMonthlyContribution: MoneyValueObject,
        private readonly _penaltyFreeDays: PenaltyFreeDaysValueObject,
        private readonly _latePenaltyPerWeek: MoneyValueObject,
        private readonly _loanInterestPercentage: PercentageValueObject,
        private readonly _clientLimit: ClientLimitValueObject,
        private readonly _ticketBooksPerRaffle: TicketBookCountValueObject,
        private readonly _ticketPrice: TicketPriceValueObject,
        private _clientIds: readonly IdValueObject[],
    ) {}

    /**
     * Creates a Natillera instance from existing data.
     */
    public static create(
        id: string,
        year: number,
        status: string,
        terms: NatilleraTerms,
        clientIds: readonly string[],
    ): Natillera {
        return Natillera.build(
            new IdValueObject(id),
            year,
            NatilleraStatusValueObject.create(status),
            terms,
            clientIds,
        );
    }

    /**
     * Registers a new Natillera, generating its identifier. It is ACTIVE unless another status is given,
     * e.g. FINISHED to record the natillera of a past year. Repeated clients are counted once.
     * @throws Exception (400) if the terms are not valid, there are no clients or there are more than the limit.
     */
    public static register(year: number, terms: NatilleraTerms, clientIds: unknown, status?: string): Natillera {
        if (!Array.isArray(clientIds) || clientIds.some((id) => typeof id !== 'string' || id.trim() === '')) {
            throw new Exception(NatilleraErrorMessages.invalidClientIds(), HttpStatus.BAD_REQUEST);
        }
        const statusValue =
            status === undefined
                ? NatilleraStatusValueObject.createActive()
                : NatilleraStatusValueObject.create(status);
        const natillera = Natillera.build(IdValueObject.generate(), year, statusValue, terms, [
            ...new Set(clientIds as string[]),
        ]);

        const count = natillera.clientIds.length;
        if (count === 0) {
            throw new Exception(NatilleraErrorMessages.noClients(), HttpStatus.BAD_REQUEST);
        }
        if (!natillera.clientLimit.allows(count)) {
            throw new Exception(
                NatilleraErrorMessages.clientLimitExceeded(count, natillera.clientLimit.toNumber()),
                HttpStatus.BAD_REQUEST,
            );
        }
        return natillera;
    }

    private static build(
        id: IdValueObject,
        year: number,
        status: NatilleraStatusValueObject,
        terms: NatilleraTerms,
        clientIds: readonly string[],
    ): Natillera {
        return new Natillera(
            id,
            NatilleraYearValueObject.create(year),
            status,
            MoneyValueObject.create(terms.managementFee, 'management fee'),
            MoneyValueObject.create(terms.minimumMonthlyContribution, 'minimum monthly contribution'),
            PenaltyFreeDaysValueObject.create(terms.penaltyFreeDays),
            MoneyValueObject.create(terms.latePenaltyPerWeek, 'late penalty per week'),
            PercentageValueObject.create(terms.loanInterestPercentage, 'loan interest percentage'),
            ClientLimitValueObject.create(terms.clientLimit),
            TicketBookCountValueObject.create(terms.ticketBooksPerRaffle),
            TicketPriceValueObject.create(terms.ticketPrice),
            clientIds.map((clientId) => new IdValueObject(clientId)),
        );
    }

    /**
     * Closes the natillera, marking it as FINISHED.
     * @throws Exception (409) if the natillera is already finished.
     */
    public finish(): void {
        if (!this._status.isActive()) {
            throw new Exception(NatilleraErrorMessages.alreadyFinished(this._year.toNumber()), HttpStatus.CONFLICT);
        }
        this._status = NatilleraStatusValueObject.createFinished();
    }

    /**
     * Checks that a client can join the natillera: it is active, the client does not take part in it yet and there is
     * room for one more client under its limit.
     * @param clientId - The identifier of the client.
     * @throws Exception (409) if the natillera is finished, the client already takes part in it or it is full.
     */
    public ensureCanAddClient(clientId: IdValueObject): void {
        const year = this._year.toNumber();
        this.ensureClientsCanChange();
        if (this.hasClient(clientId)) {
            throw new Exception(
                NatilleraErrorMessages.clientAlreadyJoined(clientId.toString(), year),
                HttpStatus.CONFLICT,
            );
        }
        if (!this._clientLimit.allows(this._clientIds.length + 1)) {
            throw new Exception(
                NatilleraErrorMessages.clientLimitReached(year, this._clientLimit.toNumber()),
                HttpStatus.CONFLICT,
            );
        }
    }

    /**
     * Adds a client to the natillera.
     * @param clientId - The identifier of the client.
     * @throws Exception (409) if the client cannot join it (see ensureCanAddClient).
     */
    public addClient(clientId: IdValueObject): void {
        this.ensureCanAddClient(clientId);
        this._clientIds = [...this._clientIds, clientId];
    }

    /**
     * Removes a client from the natillera.
     * @param clientId - The identifier of the client.
     * @throws Exception (409) if the natillera is finished, the client does not take part in it or it is its last
     * client: a natillera needs at least one.
     */
    public removeClient(clientId: IdValueObject): void {
        const year = this._year.toNumber();
        this.ensureClientsCanChange();
        if (!this.hasClient(clientId)) {
            throw new Exception(NatilleraErrorMessages.clientNotJoined(clientId.toString(), year), HttpStatus.CONFLICT);
        }
        if (this._clientIds.length <= 1) {
            throw new Exception(NatilleraErrorMessages.lastClient(year), HttpStatus.CONFLICT);
        }
        this._clientIds = this._clientIds.filter((id) => id.toString() !== clientId.toString());
    }

    /**
     * Checks that the contributions of a client to the natillera can be recorded or changed: the natillera is active
     * and the client takes part in it.
     * @param clientId - The identifier of the client.
     * @throws Exception (409) if the natillera is finished or the client does not take part in it.
     */
    public ensureAcceptsContributionsFrom(clientId: IdValueObject): void {
        const year = this._year.toNumber();
        if (!this._status.isActive()) {
            throw new Exception(NatilleraErrorMessages.finishedContributionsLocked(year), HttpStatus.CONFLICT);
        }
        if (!this.hasClient(clientId)) {
            throw new Exception(NatilleraErrorMessages.clientNotJoined(clientId.toString(), year), HttpStatus.CONFLICT);
        }
    }

    /**
     * Whether the client takes part in the natillera.
     * @param clientId - The identifier of the client.
     */
    public hasClient(clientId: IdValueObject): boolean {
        return this._clientIds.some((id) => id.toString() === clientId.toString());
    }

    /**
     * Only an active natillera can change its clients.
     * @throws Exception (409) if the natillera is finished.
     */
    private ensureClientsCanChange(): void {
        if (!this._status.isActive()) {
            throw new Exception(
                NatilleraErrorMessages.finishedClientsLocked(this._year.toNumber()),
                HttpStatus.CONFLICT,
            );
        }
    }

    get id(): IdValueObject {
        return this._id;
    }

    get year(): NatilleraYearValueObject {
        return this._year;
    }

    get status(): NatilleraStatusValueObject {
        return this._status;
    }

    get managementFee(): MoneyValueObject {
        return this._managementFee;
    }

    get minimumMonthlyContribution(): MoneyValueObject {
        return this._minimumMonthlyContribution;
    }

    get penaltyFreeDays(): PenaltyFreeDaysValueObject {
        return this._penaltyFreeDays;
    }

    get latePenaltyPerWeek(): MoneyValueObject {
        return this._latePenaltyPerWeek;
    }

    get loanInterestPercentage(): PercentageValueObject {
        return this._loanInterestPercentage;
    }

    get clientLimit(): ClientLimitValueObject {
        return this._clientLimit;
    }

    get ticketBooksPerRaffle(): TicketBookCountValueObject {
        return this._ticketBooksPerRaffle;
    }

    get ticketPrice(): TicketPriceValueObject {
        return this._ticketPrice;
    }

    get clientIds(): readonly IdValueObject[] {
        return this._clientIds;
    }
}
