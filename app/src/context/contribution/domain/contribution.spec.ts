import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { Contribution, ContributionSlot } from './contribution';
import { ContributionAmountValueObject } from './value-object/contribution-amount.value-object';
import { ContributionMonthValueObject } from './value-object/contribution-month.value-object';

describe('Contribution', () => {
    it('records the amount of a client in a month of a natillera', () => {
        const contribution = Contribution.record(ContributionSlot.create('natillera-1', 'client-1', 3), 50_000);

        expect(contribution.natilleraId.toString()).toBe('natillera-1');
        expect(contribution.clientId.toString()).toBe('client-1');
        expect(contribution.month.toNumber()).toBe(3);
        expect(contribution.amount.toNumber()).toBe(50_000);
        expect(contribution.slot.month.toNumber()).toBe(3);
    });

    it('rehydrates a stored contribution', () => {
        expect(Contribution.create('natillera-1', 'client-1', 11, 1).month.toNumber()).toBe(11);
    });

    it.each([undefined, '', '  ', 7])('rejects the client %p', (clientId) => {
        const error = syncExceptionOf(() => ContributionSlot.create('natillera-1', clientId, 1));

        expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(error.message).toContain('client');
    });

    it.each([1, 11])('accepts the month %p', (month) => {
        expect(ContributionMonthValueObject.create(month).toNumber()).toBe(month);
    });

    it.each([0, 12, 1.5, '3'])('rejects the month %p: contributions run from January to November', (month) => {
        expect(syncExceptionOf(() => ContributionMonthValueObject.create(month)).message).toContain('(November)');
    });

    it.each([1, 2_147_483_647])('accepts the amount %p', (amount) => {
        expect(ContributionAmountValueObject.create(amount).toNumber()).toBe(amount);
    });

    it.each([0, -1, 2_147_483_648, 10.5, '100'])('rejects the amount %p', (amount) => {
        expect(syncExceptionOf(() => ContributionAmountValueObject.create(amount)).message).toContain('delete it');
    });
});
