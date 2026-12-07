import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { ContributionErrorMessages } from './error/contribution-error.constant';
import { ContributionAmountValueObject } from './value-object/contribution-amount.value-object';
import { ContributionMonthValueObject } from './value-object/contribution-month.value-object';

/**
 * ContributionSlot identifies the month of a natillera a client contributes for. Each client has at most one
 * contribution per month of a natillera.
 */
export class ContributionSlot {
    /**
     * @param _natilleraId - The identifier of the natillera.
     * @param _clientId - The identifier of the client, who takes part in the natillera.
     * @param _month - The month, from 1 (January) to 11 (November).
     */
    constructor(
        private readonly _natilleraId: IdValueObject,
        private readonly _clientId: IdValueObject,
        private readonly _month: ContributionMonthValueObject,
    ) {}

    /**
     * Creates a ContributionSlot, validating its data.
     * @throws Exception (400) if the client or the month are not valid.
     */
    public static create(natilleraId: string, clientId: unknown, month: unknown): ContributionSlot {
        if (typeof clientId !== 'string' || clientId.trim() === '') {
            throw new Exception(ContributionErrorMessages.invalidClientId(clientId), HttpStatus.BAD_REQUEST);
        }
        return new ContributionSlot(
            new IdValueObject(natilleraId),
            new IdValueObject(clientId),
            ContributionMonthValueObject.create(month),
        );
    }

    get natilleraId(): IdValueObject {
        return this._natilleraId;
    }

    get clientId(): IdValueObject {
        return this._clientId;
    }

    get month(): ContributionMonthValueObject {
        return this._month;
    }
}

/**
 * Contribution is the money (abono) a client of a natillera pays in for one month. Every month from January to
 * November each client contributes; the amount can be any, not only the natillera's minimum.
 */
export class Contribution {
    /**
     * @param _slot - The natillera, client and month the contribution is for.
     * @param _amount - The amount contributed, in pesos.
     */
    constructor(
        private readonly _slot: ContributionSlot,
        private readonly _amount: ContributionAmountValueObject,
    ) {}

    /**
     * Creates a Contribution instance from existing data.
     */
    public static create(natilleraId: string, clientId: string, month: number, amount: number): Contribution {
        return new Contribution(
            ContributionSlot.create(natilleraId, clientId, month),
            ContributionAmountValueObject.create(amount),
        );
    }

    /**
     * Records the contribution of a client for a month, validating it.
     * @throws Exception (400) if the amount is not valid.
     */
    public static record(slot: ContributionSlot, amount: unknown): Contribution {
        return new Contribution(slot, ContributionAmountValueObject.create(amount));
    }

    get slot(): ContributionSlot {
        return this._slot;
    }

    get natilleraId(): IdValueObject {
        return this._slot.natilleraId;
    }

    get clientId(): IdValueObject {
        return this._slot.clientId;
    }

    get month(): ContributionMonthValueObject {
        return this._slot.month;
    }

    get amount(): ContributionAmountValueObject {
        return this._amount;
    }
}
