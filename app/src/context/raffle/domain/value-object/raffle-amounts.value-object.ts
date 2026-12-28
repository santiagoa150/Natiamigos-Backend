import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { RaffleErrorMessages } from '../error/raffle-error.constant';

/** The most ticket books a raffle can sell. */
export const MAX_TICKET_BOOKS = 100;

/** The highest price a ticket can have, in Colombian pesos. */
export const MAX_TICKET_PRICE = 1_000_000;

/** The highest amount the database keeps, in Colombian pesos. */
const MAX_AMOUNT = 2_147_483_647;

function isWholeBetween(value: unknown, min: number, max: number): value is number {
    return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

/**
 * TicketBooksValueObject encapsulates how many ticket books (talonarios) of 100 tickets each a raffle sells.
 */
export class TicketBooksValueObject extends NumberValueObject {
    /**
     * Creates a new instance of TicketBooksValueObject with the provided value.
     * @param value - The number of ticket books to be encapsulated.
     * @throws Exception (400) if it is not a whole number between 1 and 100.
     */
    public static create(value: unknown): TicketBooksValueObject {
        if (!isWholeBetween(value, 1, MAX_TICKET_BOOKS)) {
            throw new Exception(
                RaffleErrorMessages.invalidTicketBooks(value, MAX_TICKET_BOOKS),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new TicketBooksValueObject(value);
    }
}

/**
 * TicketPriceValueObject encapsulates the price of each ticket (boleta) of a raffle, in Colombian pesos.
 */
export class TicketPriceValueObject extends NumberValueObject {
    /**
     * Creates a new instance of TicketPriceValueObject with the provided value.
     * @param value - The price to be encapsulated.
     * @throws Exception (400) if it is not a whole amount of pesos between 1 and 1000000.
     */
    public static create(value: unknown): TicketPriceValueObject {
        if (!isWholeBetween(value, 1, MAX_TICKET_PRICE)) {
            throw new Exception(
                RaffleErrorMessages.invalidTicketPrice(value, MAX_TICKET_PRICE),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new TicketPriceValueObject(value);
    }
}

/**
 * RaffleProfitValueObject encapsulates what a raffle earned for the natillera, in Colombian pesos: what its tickets
 * collected minus the prizes. It is never negative, nor more than what the raffle collects.
 */
export class RaffleProfitValueObject extends NumberValueObject {
    /**
     * Creates a new instance of RaffleProfitValueObject with the provided value.
     * @param value - The profit to be encapsulated.
     * @param collected - What the raffle collects, in pesos: the highest profit it can have. When omitted, only the
     * highest amount the database keeps bounds it.
     * @throws Exception (400) if it is not a whole amount of pesos between 0 and what the raffle collects.
     */
    public static create(value: unknown, collected = MAX_AMOUNT): RaffleProfitValueObject {
        const max = Math.min(collected, MAX_AMOUNT);
        if (!isWholeBetween(value, 0, max)) {
            throw new Exception(RaffleErrorMessages.invalidProfit(value, max), HttpStatus.BAD_REQUEST);
        }
        return new RaffleProfitValueObject(value);
    }
}

/**
 * TicketsPerClientValueObject encapsulates how many tickets each client of a raffle sells. When the tickets do not
 * split evenly among the clients, some of them get one less.
 */
export class TicketsPerClientValueObject extends NumberValueObject {
    /**
     * Creates a new instance of TicketsPerClientValueObject with the provided value.
     * @param value - The tickets per client to be encapsulated.
     * @throws Exception (400) if it is not a whole number of at least 1.
     */
    public static create(value: unknown): TicketsPerClientValueObject {
        if (!isWholeBetween(value, 1, MAX_AMOUNT)) {
            throw new Exception(RaffleErrorMessages.invalidTicketsPerClient(value), HttpStatus.BAD_REQUEST);
        }
        return new TicketsPerClientValueObject(value);
    }
}

/**
 * AssignedTicketsValueObject encapsulates how many tickets of a raffle already have their number (ticket book and
 * number from 00 to 99) assigned to a client. It is never more than the tickets the raffle sells.
 */
export class AssignedTicketsValueObject extends NumberValueObject {
    /**
     * Creates a new instance of AssignedTicketsValueObject with the provided value.
     * @param value - The assigned tickets to be encapsulated.
     * @param tickets - The tickets the raffle sells: the most that can be assigned. When omitted, only the highest
     * amount the database keeps bounds it.
     * @throws Exception (400) if it is not a whole number between 0 and the tickets of the raffle.
     */
    public static create(value: unknown, tickets = MAX_AMOUNT): AssignedTicketsValueObject {
        if (!isWholeBetween(value, 0, tickets)) {
            throw new Exception(RaffleErrorMessages.invalidAssignedTickets(value, tickets), HttpStatus.BAD_REQUEST);
        }
        return new AssignedTicketsValueObject(value);
    }
}
