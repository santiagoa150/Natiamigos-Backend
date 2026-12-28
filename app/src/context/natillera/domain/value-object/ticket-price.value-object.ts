import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

/** The highest price a raffle ticket can have, in Colombian pesos. */
export const MAX_TICKET_PRICE = 1_000_000;

/**
 * TicketPriceValueObject encapsulates the price of each raffle ticket (boleta) of a natillera, in Colombian pesos.
 */
export class TicketPriceValueObject extends NumberValueObject {
    /**
     * Creates a new instance of TicketPriceValueObject with the provided value.
     * @param value - The price to be encapsulated.
     * @throws Exception (400) if it is not a whole amount of pesos between 1 and 1000000.
     */
    public static create(value: number): TicketPriceValueObject {
        if (!Number.isInteger(value) || value < 1 || value > MAX_TICKET_PRICE) {
            throw new Exception(
                NatilleraErrorMessages.invalidTicketPrice(value, MAX_TICKET_PRICE),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new TicketPriceValueObject(value);
    }
}
