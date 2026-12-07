import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

const MAX_CLIENTS = 10_000;

/**
 * ClientLimitValueObject encapsulates the most clients a natillera can have.
 */
export class ClientLimitValueObject extends NumberValueObject {
    /**
     * Creates a new instance of ClientLimitValueObject with the provided value.
     * @param value - The limit to be encapsulated.
     * @throws Exception (400) if the limit is not a whole number between 1 and 10000.
     */
    public static create(value: number): ClientLimitValueObject {
        if (!Number.isInteger(value) || value < 1 || value > MAX_CLIENTS) {
            throw new Exception(NatilleraErrorMessages.invalidClientLimit(value, MAX_CLIENTS), HttpStatus.BAD_REQUEST);
        }
        return new ClientLimitValueObject(value);
    }

    /**
     * Whether the given number of clients fits within the limit.
     * @param count - The number of clients.
     */
    public allows(count: number): boolean {
        return count <= this.value;
    }
}
