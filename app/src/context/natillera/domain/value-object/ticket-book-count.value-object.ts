import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

/** The most ticket books a raffle of a natillera can sell. */
export const MAX_TICKET_BOOKS = 100;

/**
 * TicketBookCountValueObject encapsulates how many ticket books (talonarios) of 100 tickets each a natillera sells in
 * every raffle.
 */
export class TicketBookCountValueObject extends NumberValueObject {
    /**
     * Creates a new instance of TicketBookCountValueObject with the provided value.
     * @param value - The number of ticket books to be encapsulated.
     * @throws Exception (400) if it is not a whole number between 1 and 100.
     */
    public static create(value: number): TicketBookCountValueObject {
        if (!Number.isInteger(value) || value < 1 || value > MAX_TICKET_BOOKS) {
            throw new Exception(
                NatilleraErrorMessages.invalidTicketBooks(value, MAX_TICKET_BOOKS),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new TicketBookCountValueObject(value);
    }
}
