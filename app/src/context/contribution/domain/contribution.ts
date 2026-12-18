import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { DateValueObject } from '@shared/domain/value-object/date.value-object';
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
 * ContributionAudit tells when a contribution was first recorded and last changed, and by which users. The users are
 * referenced by their identifiers, owned by the user context.
 */
export class ContributionAudit {
    /**
     * @param _createdAt - When the contribution was first recorded.
     * @param _createdBy - The identifier of the user that first recorded it.
     * @param _updatedAt - When its amount was last recorded; the same as `_createdAt` until it changes.
     * @param _updatedBy - The identifier of the user that last recorded its amount.
     */
    constructor(
        private readonly _createdAt: DateValueObject,
        private readonly _createdBy: IdValueObject,
        private readonly _updatedAt: DateValueObject,
        private readonly _updatedBy: IdValueObject,
    ) {}

    /**
     * Creates a ContributionAudit instance from existing data.
     */
    public static create(createdAt: Date, createdBy: string, updatedAt: Date, updatedBy: string): ContributionAudit {
        return new ContributionAudit(
            DateValueObject.create(createdAt),
            new IdValueObject(createdBy),
            DateValueObject.create(updatedAt),
            new IdValueObject(updatedBy),
        );
    }

    /**
     * The audit of a contribution a user records at a moment: created and last changed by that user, then.
     * @param userId - The identifier of the user recording it.
     * @param at - When it is recorded.
     */
    public static recordedBy(userId: string, at: Date): ContributionAudit {
        return ContributionAudit.create(at, userId, at, userId);
    }

    get createdAt(): DateValueObject {
        return this._createdAt;
    }

    get createdBy(): IdValueObject {
        return this._createdBy;
    }

    get updatedAt(): DateValueObject {
        return this._updatedAt;
    }

    get updatedBy(): IdValueObject {
        return this._updatedBy;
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
     * @param _audit - When the contribution was recorded and changed, and by whom.
     */
    constructor(
        private readonly _slot: ContributionSlot,
        private readonly _amount: ContributionAmountValueObject,
        private readonly _audit: ContributionAudit,
    ) {}

    /**
     * Creates a Contribution instance from existing data.
     */
    public static create(
        natilleraId: string,
        clientId: string,
        month: number,
        amount: number,
        audit: ContributionAudit,
    ): Contribution {
        return new Contribution(
            ContributionSlot.create(natilleraId, clientId, month),
            ContributionAmountValueObject.create(amount),
            audit,
        );
    }

    /**
     * Records the contribution of a client for a month, validating it. If the month already had one, the stored
     * contribution keeps who first recorded it and when: see ContributionRepository.save.
     * @param slot - The natillera, client and month.
     * @param amount - The amount, in pesos.
     * @param userId - The identifier of the user recording it.
     * @param at - When it is recorded; now by default.
     * @throws Exception (400) if the amount is not valid.
     */
    public static record(slot: ContributionSlot, amount: unknown, userId: string, at = new Date()): Contribution {
        return new Contribution(
            slot,
            ContributionAmountValueObject.create(amount),
            ContributionAudit.recordedBy(userId, at),
        );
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

    get audit(): ContributionAudit {
        return this._audit;
    }
}
