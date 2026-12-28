import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import {
    RaffleProfitValueObject,
    TicketBooksValueObject,
    TicketPriceValueObject,
    AssignedTicketsValueObject,
    TicketsPerClientValueObject,
} from './raffle-amounts.value-object';
import { RaffleDateValueObject } from './raffle-date.value-object';
import { OPEN_RAFFLE_STATUSES, RaffleStatusValueObject } from './raffle-status.value-object';

function expectBadRequest(create: () => unknown, message: string): void {
    const error = syncExceptionOf(create);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error.message).toContain(message);
}

describe('raffle value objects', () => {
    it.each(['2026-03-01', '2028-02-29', '2026-12-31'])('accept the date %p', (date) => {
        expect(RaffleDateValueObject.create(date).toString()).toBe(date);
    });

    it.each([
        '2026-02-29',
        '2026-13-01',
        '2026-04-31',
        '2026-3-1',
        '01/03/2026',
        '2026-03-01T00:00:00Z',
        20260301,
        null,
    ])('reject the date %p, naming the field', (date) => {
        expectBadRequest(() => RaffleDateValueObject.create(date, 'draw date'), 'The draw date');
    });

    it('name a generic date when no field is given', () => {
        expectBadRequest(() => RaffleDateValueObject.create('soon'), 'The date');
    });

    it('compare dates by day', () => {
        const first = RaffleDateValueObject.create('2026-03-01');
        const second = RaffleDateValueObject.create('2026-03-28');

        expect(first.isBefore(second)).toBe(true);
        expect(second.isBefore(first)).toBe(false);
        expect(first.isBefore(RaffleDateValueObject.create('2026-03-01'))).toBe(false);
    });

    it.each([
        ['SELECTING_NUMBERS', [true, false, false]],
        ['IN_PROGRESS', [false, true, false]],
        ['FINISHED', [false, false, true]],
    ])('know which status %p is', (status, [selecting, inProgress, finished]) => {
        const value = RaffleStatusValueObject.create(status);

        expect(value.isSelectingNumbers()).toBe(selecting);
        expect(value.isInProgress()).toBe(inProgress);
        expect(value.isFinished()).toBe(finished);
    });

    it('create each status', () => {
        expect(RaffleStatusValueObject.createSelectingNumbers().toString()).toBe('SELECTING_NUMBERS');
        expect(RaffleStatusValueObject.createInProgress().toString()).toBe('IN_PROGRESS');
        expect(RaffleStatusValueObject.createFinished().toString()).toBe('FINISHED');
        expect(OPEN_RAFFLE_STATUSES).toEqual(['SELECTING_NUMBERS', 'IN_PROGRESS']);
    });

    it('reject an unknown status', () => {
        expectBadRequest(() => RaffleStatusValueObject.create('PAUSED'), 'SELECTING_NUMBERS, IN_PROGRESS, FINISHED');
    });

    it.each([1, 41])('accept %p tickets per client', (tickets) => {
        expect(TicketsPerClientValueObject.create(tickets).toNumber()).toBe(tickets);
    });

    it.each([0, 1.5, '6'])('reject %p tickets per client', (tickets) => {
        expectBadRequest(() => TicketsPerClientValueObject.create(tickets), 'at least 1');
    });

    it.each([0, 900])('accept %p assigned tickets of 900', (assigned) => {
        expect(AssignedTicketsValueObject.create(assigned, 900).toNumber()).toBe(assigned);
    });

    it.each([-1, 901, 1.5, '6'])('reject %p assigned tickets of 900', (assigned) => {
        expectBadRequest(() => AssignedTicketsValueObject.create(assigned, 900), 'between 0 and 900');
    });

    it('bound the assigned tickets only by what the database keeps when no tickets are given', () => {
        expect(AssignedTicketsValueObject.create(5_000).toNumber()).toBe(5_000);
    });

    it.each([1, 100])('accept %p ticket books', (books) => {
        expect(TicketBooksValueObject.create(books).toNumber()).toBe(books);
    });

    it.each([0, 101, 1.5, '9'])('reject %p ticket books', (books) => {
        expectBadRequest(() => TicketBooksValueObject.create(books), 'between 1 and 100');
    });

    it.each([1, 1_000_000])('accept a ticket price of %p', (price) => {
        expect(TicketPriceValueObject.create(price).toNumber()).toBe(price);
    });

    it.each([0, 1_000_001, 20_000.5, null])('reject a ticket price of %p', (price) => {
        expectBadRequest(() => TicketPriceValueObject.create(price), 'between 1 and 1000000');
    });

    it.each([0, 9_000_000, 18_000_000])('accept a profit of %p up to what the raffle collects', (profit) => {
        expect(RaffleProfitValueObject.create(profit, 18_000_000).toNumber()).toBe(profit);
    });

    it.each([-1, 18_000_001, 100.5, '9000000', undefined])('reject a profit of %p', (profit) => {
        expectBadRequest(() => RaffleProfitValueObject.create(profit, 18_000_000), 'between 0 and 18000000');
    });

    it('bound a profit only by what the database keeps when what the raffle collects is not given', () => {
        expect(RaffleProfitValueObject.create(2_147_483_647).toNumber()).toBe(2_147_483_647);
        expectBadRequest(() => RaffleProfitValueObject.create(2_147_483_648), 'between 0 and 2147483647');
    });
});
