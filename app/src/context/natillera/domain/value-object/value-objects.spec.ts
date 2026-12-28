import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { ClientLimitValueObject } from './client-limit.value-object';
import { MoneyValueObject } from './money.value-object';
import { NatilleraStatusValueObject } from './natillera-status.value-object';
import { NatilleraYearValueObject } from './natillera-year.value-object';
import { PenaltyFreeDaysValueObject } from './penalty-free-days.value-object';
import { PercentageValueObject } from './percentage.value-object';
import { TicketBookCountValueObject } from './ticket-book-count.value-object';
import { TicketPriceValueObject } from './ticket-price.value-object';

function expectBadRequest(create: () => unknown, message: string): void {
    const error = syncExceptionOf(create);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error.message).toContain(message);
}

describe('natillera value objects', () => {
    it.each([2000, 2026, 2100])('accept the year %p', (year) => {
        expect(NatilleraYearValueObject.create(year).toNumber()).toBe(year);
    });

    it.each([1999, 2101, 2026.5])('reject the year %p', (year) => {
        expectBadRequest(() => NatilleraYearValueObject.create(year), 'between 2000 and 2100');
    });

    it.each([0, 2_147_483_647])('accept the amount %p', (amount) => {
        expect(MoneyValueObject.create(amount).toNumber()).toBe(amount);
    });

    it.each([-1, 2_147_483_648, 10.5])('reject the amount %p, naming the field', (amount) => {
        expectBadRequest(() => MoneyValueObject.create(amount, 'management fee'), 'management fee');
    });

    it('name a generic amount when no field is given', () => {
        expectBadRequest(() => MoneyValueObject.create(-1), 'The amount');
    });

    it.each([0, 31])('accept %p penalty-free days', (days) => {
        expect(PenaltyFreeDaysValueObject.create(days).toNumber()).toBe(days);
    });

    it.each([-1, 32, 1.5])('reject %p penalty-free days', (days) => {
        expectBadRequest(() => PenaltyFreeDaysValueObject.create(days), 'between 0 and 31');
    });

    it.each([0, 2.5, 12.34, 100])('accept the percentage %p', (percentage) => {
        expect(PercentageValueObject.create(percentage).toNumber()).toBe(percentage);
    });

    it.each([-0.01, 100.01, 1.234, Number.NaN, Number.POSITIVE_INFINITY])('reject the percentage %p', (percentage) => {
        expectBadRequest(() => PercentageValueObject.create(percentage), 'percentage');
    });

    it('reject a percentage that is not a number', () => {
        expectBadRequest(() => PercentageValueObject.validate('5', 'loan interest'), 'loan interest');
    });

    it.each([1, 10_000])('accept a client limit of %p', (limit) => {
        expect(ClientLimitValueObject.create(limit).allows(limit)).toBe(true);
        expect(ClientLimitValueObject.create(limit).allows(limit + 1)).toBe(false);
    });

    it.each([0, 10_001, 2.5])('reject a client limit of %p', (limit) => {
        expectBadRequest(() => ClientLimitValueObject.create(limit), 'between 1 and 10000');
    });

    it.each([1, 100])('accept %p ticket books per raffle', (books) => {
        expect(TicketBookCountValueObject.create(books).toNumber()).toBe(books);
    });

    it.each([0, 101, 1.5])('reject %p ticket books per raffle', (books) => {
        expectBadRequest(() => TicketBookCountValueObject.create(books), 'between 1 and 100');
    });

    it.each([1, 1_000_000])('accept a ticket price of %p', (price) => {
        expect(TicketPriceValueObject.create(price).toNumber()).toBe(price);
    });

    it.each([0, 1_000_001, 20_000.5])('reject a ticket price of %p', (price) => {
        expectBadRequest(() => TicketPriceValueObject.create(price), 'between 1 and 1000000');
    });

    it('know whether the status is active', () => {
        expect(NatilleraStatusValueObject.create('ACTIVE').isActive()).toBe(true);
        expect(NatilleraStatusValueObject.create('FINISHED').isActive()).toBe(false);
        expect(NatilleraStatusValueObject.createActive().toString()).toBe('ACTIVE');
        expect(NatilleraStatusValueObject.createFinished().toString()).toBe('FINISHED');
    });

    it('reject an unknown status', () => {
        expectBadRequest(() => NatilleraStatusValueObject.create('PAUSED'), 'ACTIVE, FINISHED');
    });
});
