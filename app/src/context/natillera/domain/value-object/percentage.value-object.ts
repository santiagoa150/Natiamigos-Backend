import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

/**
 * PercentageValueObject encapsulates a percentage expressed from 0 to 100 (2.5 means 2.5 %), with at most 2 decimals.
 */
export class PercentageValueObject extends NumberValueObject {
    /**
     * Creates a new instance of PercentageValueObject with the provided value.
     * @param value - The percentage to be encapsulated.
     * @param field - The name of the field, used in the error message.
     */
    public static create(value: number, field = 'percentage'): PercentageValueObject {
        PercentageValueObject.validate(value, field);
        return new PercentageValueObject(value);
    }

    /**
     * Validates that the given value is a percentage between 0 and 100 with at most 2 decimals.
     * @param value - The percentage to validate.
     * @param field - The name of the field, used in the error message.
     */
    public static validate(value: unknown, field = 'percentage'): void {
        const isValid =
            typeof value === 'number' &&
            Number.isFinite(value) &&
            value >= 0 &&
            value <= 100 &&
            Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
        if (!isValid) {
            throw new Exception(NatilleraErrorMessages.invalidPercentage(field, value), HttpStatus.BAD_REQUEST);
        }
    }
}
