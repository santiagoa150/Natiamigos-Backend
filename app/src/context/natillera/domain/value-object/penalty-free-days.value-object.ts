import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

const MAX_DAYS = 31;

/**
 * PenaltyFreeDaysValueObject encapsulates the days a member has to pay the monthly contribution before being fined.
 */
export class PenaltyFreeDaysValueObject extends NumberValueObject {
    /**
     * Creates a new instance of PenaltyFreeDaysValueObject with the provided value.
     * @param value - The number of days to be encapsulated.
     */
    public static create(value: number): PenaltyFreeDaysValueObject {
        PenaltyFreeDaysValueObject.validate(value);
        return new PenaltyFreeDaysValueObject(value);
    }

    /**
     * Validates that the given value is a whole number of days within a month.
     * @param value - The number of days to validate.
     */
    public static validate(value: unknown): void {
        if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > MAX_DAYS) {
            throw new Exception(NatilleraErrorMessages.invalidPenaltyFreeDays(value, MAX_DAYS), HttpStatus.BAD_REQUEST);
        }
    }
}
