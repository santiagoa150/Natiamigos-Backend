import { HttpStatus } from '@nestjs/common';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { TERMS, aNatillera } from '@test/support/builders';
import { syncExceptionOf } from '@test/support/unit';
import { Natillera } from './natillera';

const id = (value: string): IdValueObject => new IdValueObject(value);

describe('Natillera', () => {
    describe('register', () => {
        it('starts active, with a new id, its terms and its clients without repeats', () => {
            const natillera = Natillera.register(2026, TERMS, ['client-1', 'client-2', 'client-1']);

            expect(natillera.id.toString()).toEqual(expect.any(String));
            expect(natillera.year.toNumber()).toBe(2026);
            expect(natillera.status.isActive()).toBe(true);
            expect(natillera.managementFee.toNumber()).toBe(TERMS.managementFee);
            expect(natillera.minimumMonthlyContribution.toNumber()).toBe(TERMS.minimumMonthlyContribution);
            expect(natillera.penaltyFreeDays.toNumber()).toBe(TERMS.penaltyFreeDays);
            expect(natillera.latePenaltyPerWeek.toNumber()).toBe(TERMS.latePenaltyPerWeek);
            expect(natillera.loanInterestPercentage.toNumber()).toBe(TERMS.loanInterestPercentage);
            expect(natillera.clientLimit.toNumber()).toBe(TERMS.clientLimit);
            expect(natillera.ticketBooksPerRaffle.toNumber()).toBe(TERMS.ticketBooksPerRaffle);
            expect(natillera.ticketPrice.toNumber()).toBe(TERMS.ticketPrice);
            expect(natillera.clientIds.map(String)).toEqual(['client-1', 'client-2']);
        });

        it('can start finished, to record a past natillera', () => {
            expect(Natillera.register(2020, TERMS, ['client-1'], 'FINISHED').status.isActive()).toBe(false);
        });

        it.each([[null], ['client-1'], [['client-1', '']], [['client-1', 2]]])(
            'rejects the clients %p',
            (clientIds) => {
                expect(syncExceptionOf(() => Natillera.register(2026, TERMS, clientIds)).getStatus()).toBe(
                    HttpStatus.BAD_REQUEST,
                );
            },
        );

        it('needs at least one client', () => {
            expect(syncExceptionOf(() => Natillera.register(2026, TERMS, [])).message).toContain('at least one client');
        });

        it('cannot start with more clients than its limit', () => {
            const error = syncExceptionOf(() =>
                Natillera.register(2026, { ...TERMS, clientLimit: 1 }, ['client-1', 'client-2']),
            );

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('its limit is 1');
        });
    });

    describe('finish', () => {
        it('finishes an active natillera', () => {
            const natillera = aNatillera();

            natillera.finish();

            expect(natillera.status.toString()).toBe('FINISHED');
        });

        it('cannot finish twice', () => {
            expect(syncExceptionOf(() => aNatillera({ status: 'FINISHED' }).finish()).getStatus()).toBe(
                HttpStatus.CONFLICT,
            );
        });
    });

    describe('clients', () => {
        it('adds a client', () => {
            const natillera = aNatillera();

            natillera.addClient(id('client-3'));

            expect(natillera.hasClient(id('client-3'))).toBe(true);
        });

        it.each<[string, Parameters<typeof aNatillera>[0], string]>([
            ['the natillera is finished', { status: 'FINISHED' }, 'is finished'],
            ['the client already takes part', { clientIds: ['client-3'] }, 'already takes part'],
            ['the natillera is full', { terms: { clientLimit: 2 } }, 'is full'],
        ])('does not add a client when %s', (_case, overrides, message) => {
            const error = syncExceptionOf(() => aNatillera(overrides).addClient(id('client-3')));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.message).toContain(message);
        });

        it('removes a client', () => {
            const natillera = aNatillera();

            natillera.removeClient(id('client-1'));

            expect(natillera.clientIds.map(String)).toEqual(['client-2']);
        });

        it.each<[string, Parameters<typeof aNatillera>[0], string, string]>([
            ['the natillera is finished', { status: 'FINISHED' }, 'client-1', 'is finished'],
            ['the client does not take part', {}, 'client-9', 'does not take part'],
            ['it is the last client', { clientIds: ['client-1'] }, 'client-1', 'last client'],
        ])('does not remove a client when %s', (_case, overrides, clientId, message) => {
            const error = syncExceptionOf(() => aNatillera(overrides).removeClient(id(clientId)));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.message).toContain(message);
        });
    });

    describe('ensureAcceptsContributionsFrom', () => {
        it('accepts contributions of its clients while active', () => {
            expect(() => aNatillera().ensureAcceptsContributionsFrom(id('client-1'))).not.toThrow();
        });

        it('rejects contributions once finished', () => {
            const error = syncExceptionOf(() =>
                aNatillera({ status: 'FINISHED' }).ensureAcceptsContributionsFrom(id('client-1')),
            );

            expect(error.message).toContain('contributions cannot change');
        });

        it('rejects contributions of other clients', () => {
            const error = syncExceptionOf(() => aNatillera().ensureAcceptsContributionsFrom(id('client-9')));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.message).toContain('does not take part');
        });
    });
});
