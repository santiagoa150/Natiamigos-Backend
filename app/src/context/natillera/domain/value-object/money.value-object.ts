import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

const MAX_AMOUNT = 2_147_483_647;

/**
 * MoneyValueObject encapsulates an amount of Colombian pesos (COP). Pesos have no cents, so it is a whole number.
 */
export class MoneyValueObject extends NumberValueObject {
    /**
     * Creates a new instance of MoneyValueObject with the provided value.
     * @param value - The amount to be encapsulated.
     * @param field - The name of the field, used in the error message.
     */
    public static create(value: number, field = 'amount'): MoneyValueObject {
        MoneyValueObject.validate(value, field);
        return new MoneyValueObject(value);
    }

    /**
     * Validates that the given value is a whole, non-negative amount of pesos.
     * @param value - The amount to validate.
     * @param field - The name of the field, used in the error message.
     */
    public static validate(value: unknown, field = 'amount'): void {
        if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > MAX_AMOUNT) {
            throw new Exception(NatilleraErrorMessages.invalidMoney(field, value), HttpStatus.BAD_REQUEST);
        }
    }
}
