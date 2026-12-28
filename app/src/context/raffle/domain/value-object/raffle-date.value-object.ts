import { HttpStatus } from '@nestjs/common';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { Exception } from '@shared/domain/error/exception';
import { RaffleErrorMessages } from '../error/raffle-error.constant';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * RaffleDateValueObject encapsulates a calendar day of a raffle, such as the day it is drawn, as a YYYY-MM-DD string:
 * it has no time and no time zone, so it is the same day wherever it is read. Two dates compare as their strings do.
 */
export class RaffleDateValueObject extends StringValueObject {
    /**
     * Creates a new instance of RaffleDateValueObject with the provided value.
     * @param value - The date to be encapsulated, as YYYY-MM-DD.
     * @param field - The name of the field, used in the error message.
     * @throws Exception (400) if it is not a calendar date in the YYYY-MM-DD format.
     */
    public static create(value: unknown, field = 'date'): RaffleDateValueObject {
        const match = typeof value === 'string' ? ISO_DATE.exec(value) : null;
        if (!match) {
            throw new Exception(RaffleErrorMessages.invalidDate(field, value), HttpStatus.BAD_REQUEST);
        }
        const [year, month, day] = match.slice(1).map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
            throw new Exception(RaffleErrorMessages.invalidDate(field, value), HttpStatus.BAD_REQUEST);
        }
        return new RaffleDateValueObject(value as string);
    }

    /**
     * Whether this date is before the given one.
     * @param other - The date to compare with.
     */
    public isBefore(other: RaffleDateValueObject): boolean {
        return this.value < other.toString();
    }
}
