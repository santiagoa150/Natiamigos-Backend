import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { Contribution, ContributionAudit, ContributionSlot } from './contribution';
import { ContributionAmountValueObject } from './value-object/contribution-amount.value-object';
import { ContributionMonthValueObject } from './value-object/contribution-month.value-object';

describe('Contribution', () => {
    const at = new Date('2026-03-05T14:30:00.000Z');

    it('records the amount of a client in a month of a natillera, and who recorded it and when', () => {
        const slot = ContributionSlot.create('natillera-1', 'client-1', 3);
        const contribution = Contribution.record(slot, 50_000, 'user-1', at);

        expect(contribution.natilleraId.toString()).toBe('natillera-1');
        expect(contribution.clientId.toString()).toBe('client-1');
        expect(contribution.month.toNumber()).toBe(3);
        expect(contribution.amount.toNumber()).toBe(50_000);
        expect(contribution.slot.month.toNumber()).toBe(3);
        expect(contribution.audit.createdAt.toDate()).toBe(at);
        expect(contribution.audit.createdBy.toString()).toBe('user-1');
        expect(contribution.audit.updatedAt.toDate()).toBe(at);
        expect(contribution.audit.updatedBy.toString()).toBe('user-1');
    });

    it('records a contribution now by default', () => {
        const before = Date.now();

        const recordedAt = Contribution.record(ContributionSlot.create('natillera-1', 'client-1', 3), 1, 'user-1').audit
            .createdAt;

        expect(recordedAt.toDate().getTime()).toBeGreaterThanOrEqual(before);
        expect(recordedAt.toDate().getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('rehydrates a stored contribution, changed after it was recorded', () => {
        const changedAt = new Date('2026-03-07T09:15:00.000Z');
        const audit = ContributionAudit.create(at, 'user-1', changedAt, 'user-2');

        const contribution = Contribution.create('natillera-1', 'client-1', 11, 1, audit);

        expect(contribution.month.toNumber()).toBe(11);
        expect(contribution.audit.createdBy.toString()).toBe('user-1');
        expect(contribution.audit.updatedAt.toIsoString()).toBe('2026-03-07T09:15:00.000Z');
        expect(contribution.audit.updatedBy.toString()).toBe('user-2');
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
