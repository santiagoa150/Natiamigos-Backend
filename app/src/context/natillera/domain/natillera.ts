import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { NatilleraErrorMessages } from './error/natillera-error.constant';
import { NatilleraStatusValueObject } from './value-object/natillera-status.value-object';
import { NatilleraYearValueObject } from './value-object/natillera-year.value-object';
import { PercentageValueObject } from './value-object/percentage.value-object';
import { MoneyValueObject } from './value-object/money.value-object';
import { PenaltyFreeDaysValueObject } from './value-object/penalty-free-days.value-object';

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
}

/**
 * Natillera is a savings group that runs for one year: every year a new natillera starts, with its own terms.
 * It is ACTIVE while its year runs and FINISHED once closed; only one natillera can be active at a time.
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
    ) {}

    /**
     * Creates a Natillera instance from existing data.
     */
    public static create(id: string, year: number, status: string, terms: NatilleraTerms): Natillera {
        return Natillera.build(new IdValueObject(id), year, NatilleraStatusValueObject.create(status), terms);
    }

    /**
     * Registers a new Natillera, generating its identifier. It is ACTIVE unless another status is given,
     * e.g. FINISHED to record the natillera of a past year.
     */
    public static register(year: number, terms: NatilleraTerms, status?: string): Natillera {
        const statusValue =
            status === undefined
                ? NatilleraStatusValueObject.createActive()
                : NatilleraStatusValueObject.create(status);
        return Natillera.build(IdValueObject.generate(), year, statusValue, terms);
    }

    private static build(
        id: IdValueObject,
        year: number,
        status: NatilleraStatusValueObject,
        terms: NatilleraTerms,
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
}
