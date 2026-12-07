import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { ClientErrorMessages } from '../error/client-error.constant';

/** Characters people write to make a phone number readable, removed before storing it. */
const SEPARATORS = /[\s().-]/g;
const PHONE_PATTERN = /^\+?\d{7,15}$/;

/**
 * PhoneValueObject encapsulates a phone number, stored with only its digits and an optional leading +
 * (e.g. "3001234567" or "+573001234567").
 */
export class PhoneValueObject extends StringValueObject {
    /**
     * Creates a new instance of PhoneValueObject, removing the spaces, dots, dashes and parentheses of the number.
     * @param value - The phone number to be encapsulated.
     * @throws Exception (400) if the number does not have between 7 and 15 digits.
     */
    public static create(value: string): PhoneValueObject {
        const phone = typeof value === 'string' ? value.replace(SEPARATORS, '') : value;
        if (typeof phone !== 'string' || !PHONE_PATTERN.test(phone)) {
            throw new Exception(ClientErrorMessages.invalidPhone(value), HttpStatus.BAD_REQUEST);
        }
        return new PhoneValueObject(phone);
    }
}
