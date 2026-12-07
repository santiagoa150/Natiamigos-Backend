import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

/**
 * NatilleraYearValueObject encapsulates the year of a natillera. There is one natillera per year.
 */
export class NatilleraYearValueObject extends NumberValueObject {
    /**
     * Creates a new instance of NatilleraYearValueObject with the provided value.
     * @param value - The year to be encapsulated.
     */
    public static create(value: number): NatilleraYearValueObject {
        NatilleraYearValueObject.validate(value);
        return new NatilleraYearValueObject(value);
    }

    /**
     * Validates that the given value is a whole year within the supported range.
     * @param value - The year to validate.
     */
    public static validate(value: unknown): void {
        if (!Number.isInteger(value) || (value as number) < MIN_YEAR || (value as number) > MAX_YEAR) {
            throw new Exception(NatilleraErrorMessages.invalidYear(value, MIN_YEAR, MAX_YEAR), HttpStatus.BAD_REQUEST);
        }
    }
}
