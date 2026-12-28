import { HttpStatus } from '@nestjs/common';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { TERMS, aNatillera } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { GetExistingClientIdsQuery } from '../../client/app/query/get-existing-client-ids.query';
import { ClientHasContributionsQuery } from '../../contribution/app/query/client-has-contributions.query';
import { NatilleraHasOpenRaffleQuery } from '../../raffle/app/query/natillera-has-open-raffle.query';
import { NatilleraErrorCodes } from '../domain/error/natillera-error.constant';
import type { NatilleraRepository } from '../domain/port/natillera.repository';
import { NatilleraApp } from './natillera.app';
import { natilleraClientLockKey } from './natillera-client.lock';
import { natilleraRafflesLockKey } from './natillera-raffles.lock';

describe('NatilleraApp', () => {
    let repository: Mocked<NatilleraRepository>;
    let bus: FakeBus;
    let lock: Mocked<LockRepository>;
    let app: NatilleraApp;

    beforeEach(() => {
        repository = mockOf<NatilleraRepository>(
            'create',
            'update',
            'addClient',
            'removeClient',
            'getActive',
            'getAll',
            'getById',
            'getByYear',
        );
        repository.getByYear.mockResolvedValue(null);
        repository.getActive.mockResolvedValue(null);
        bus = fakeBus()
            .on(GetExistingClientIdsQuery, (query) => query.ids)
            .on(ClientHasContributionsQuery, () => false)
            .on(NatilleraHasOpenRaffleQuery, () => false);
        lock = mockOf<LockRepository>('runExclusive');
        lock.runExclusive.mockImplementation((_key: string, work: () => Promise<unknown>) => work());
        app = new NatilleraApp(repository, bus as never, lock);
    });

    describe('create', () => {
        it('creates the natillera with its clients', async () => {
            const natillera = await app.create(2026, TERMS, ['client-1', 'client-2']);

            expect(repository.create).toHaveBeenCalledWith(natillera);
            expect(bus.sent(GetExistingClientIdsQuery)[0].ids).toEqual(['client-1', 'client-2']);
        });

        it('rejects a year that already has a natillera', async () => {
            repository.getByYear.mockResolvedValue(aNatillera({ year: 2026 }));

            const error = await exceptionOf(() => app.create(2026, TERMS, ['client-1']));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('rejects clients that do not exist', async () => {
            bus.on(GetExistingClientIdsQuery, () => ['client-1']);

            const error = await exceptionOf(() => app.create(2026, TERMS, ['client-1', 'client-9']));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('client-9');
        });

        it('rejects a second active natillera', async () => {
            repository.getActive.mockResolvedValue(aNatillera({ year: 2025 }));

            const error = await exceptionOf(() => app.create(2026, TERMS, ['client-1']));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.message).toContain('2025');
        });

        it('creates a finished natillera while another one is active', async () => {
            repository.getActive.mockResolvedValue(aNatillera({ year: 2026 }));

            await app.create(2020, TERMS, ['client-1'], 'FINISHED');

            expect(repository.getActive).not.toHaveBeenCalled();
            expect(repository.create).toHaveBeenCalled();
        });
    });

    describe('finish', () => {
        it('finishes the natillera of the year holding the natillera-raffles lock', async () => {
            repository.getByYear.mockResolvedValue(aNatillera());
            lock.runExclusive.mockImplementation(async (_key: string, work: () => Promise<unknown>) => {
                expect(repository.update).not.toHaveBeenCalled();
                const result = await work();
                expect(repository.update).toHaveBeenCalled();
                return result;
            });

            const natillera = await app.finish(2026);

            expect(natillera.status.toString()).toBe('FINISHED');
            expect(repository.update).toHaveBeenCalledWith(natillera);
            expect(lock.runExclusive).toHaveBeenCalledWith(
                natilleraRafflesLockKey('natillera-1'),
                expect.any(Function),
            );
            expect(bus.sent(NatilleraHasOpenRaffleQuery)[0].natilleraId).toBe('natillera-1');
        });

        it('keeps the natillera active while one of its raffles is open', async () => {
            repository.getByYear.mockResolvedValue(aNatillera());
            bus.on(NatilleraHasOpenRaffleQuery, () => true);

            const error = await exceptionOf(() => app.finish(2026));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(NatilleraErrorCodes.raffleInProgress);
            expect(repository.update).not.toHaveBeenCalled();
        });

        it('does not ask for raffles when the natillera is already finished', async () => {
            repository.getByYear.mockResolvedValue(aNatillera({ status: 'FINISHED' }));

            expect((await exceptionOf(() => app.finish(2026))).getStatus()).toBe(HttpStatus.CONFLICT);
            expect(bus.sent(NatilleraHasOpenRaffleQuery)).toHaveLength(0);
        });

        it('fails when the year has no natillera', async () => {
            expect((await exceptionOf(() => app.finish(2026))).getStatus()).toBe(HttpStatus.NOT_FOUND);
        });
    });

    describe('addClientToActive', () => {
        it('adds the client to the active natillera', async () => {
            const active = aNatillera();
            repository.getActive.mockResolvedValue(active);

            await app.addClientToActive('client-3');

            expect(repository.addClient).toHaveBeenCalledWith(active, expect.objectContaining({ value: 'client-3' }));
        });

        it('does nothing when the client already takes part', async () => {
            repository.getActive.mockResolvedValue(aNatillera());

            await app.addClientToActive('client-1');

            expect(repository.addClient).not.toHaveBeenCalled();
        });

        it('fails when the client does not exist', async () => {
            repository.getActive.mockResolvedValue(aNatillera());
            bus.on(GetExistingClientIdsQuery, () => []);

            expect((await exceptionOf(() => app.addClientToActive('client-3'))).getStatus()).toBe(HttpStatus.NOT_FOUND);
        });

        it('fails when no natillera is active', async () => {
            expect((await exceptionOf(() => app.addClientToActive('client-3'))).getStatus()).toBe(HttpStatus.CONFLICT);
        });
    });

    describe('removeClientFromActive', () => {
        it('removes the client holding the natillera-client lock', async () => {
            const active = aNatillera();
            repository.getActive.mockResolvedValue(active);
            lock.runExclusive.mockImplementation(async (key: string, work: () => Promise<unknown>) => {
                expect(repository.removeClient).not.toHaveBeenCalled();
                const result = await work();
                expect(repository.removeClient).toHaveBeenCalled();
                return result;
            });

            await app.removeClientFromActive('client-1');

            expect(lock.runExclusive).toHaveBeenCalledWith(
                natilleraClientLockKey('natillera-1', 'client-1'),
                expect.any(Function),
            );
            expect(active.clientIds.map(String)).toEqual(['client-2']);
        });

        it('does nothing when the client does not take part', async () => {
            repository.getActive.mockResolvedValue(aNatillera());

            await app.removeClientFromActive('client-9');

            expect(lock.runExclusive).not.toHaveBeenCalled();
        });

        it('keeps a client that already contributed', async () => {
            repository.getActive.mockResolvedValue(aNatillera());
            bus.on(ClientHasContributionsQuery, () => true);

            const error = await exceptionOf(() => app.removeClientFromActive('client-1'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe('CLIENT_HAS_CONTRIBUTIONS');
            expect(repository.removeClient).not.toHaveBeenCalled();
        });
    });

    describe('checks for other contexts', () => {
        it('ensures the active natillera can take a client', async () => {
            repository.getActive.mockResolvedValue(aNatillera({ terms: { clientLimit: 2 } }));

            expect((await exceptionOf(() => app.ensureActiveAcceptsClient('client-3'))).message).toContain('is full');
        });

        it('ensures a natillera accepts a contribution', async () => {
            repository.getById.mockResolvedValue(aNatillera());

            await expect(app.ensureAcceptsContribution('natillera-1', 'client-1')).resolves.toBeUndefined();
            expect(
                (await exceptionOf(() => app.ensureAcceptsContribution('natillera-1', 'client-9'))).getStatus(),
            ).toBe(HttpStatus.CONFLICT);
        });

        it('fails the contribution check of a natillera that does not exist', async () => {
            repository.getById.mockResolvedValue(null);

            expect(
                (await exceptionOf(() => app.ensureAcceptsContribution('natillera-9', 'client-1'))).getStatus(),
            ).toBe(HttpStatus.NOT_FOUND);
        });
    });

    describe('queries', () => {
        it('gives the clients of a natillera, or null if it does not exist', async () => {
            repository.getById.mockResolvedValueOnce(aNatillera()).mockResolvedValueOnce(null);

            await expect(app.getClientIds('natillera-1')).resolves.toEqual(['client-1', 'client-2']);
            await expect(app.getClientIds('natillera-9')).resolves.toBeNull();
        });

        it('summarizes a natillera, or gives null if it does not exist', async () => {
            repository.getById.mockResolvedValueOnce(aNatillera()).mockResolvedValueOnce(null);

            await expect(app.getSummary('natillera-1')).resolves.toEqual({
                id: 'natillera-1',
                year: 2026,
                status: 'ACTIVE',
                minimumMonthlyContribution: TERMS.minimumMonthlyContribution,
                ticketBooksPerRaffle: TERMS.ticketBooksPerRaffle,
                ticketPrice: TERMS.ticketPrice,
                clientIds: ['client-1', 'client-2'],
            });
            await expect(app.getSummary('natillera-9')).resolves.toBeNull();
        });

        it('summarizes the active natillera, or gives null if none is active', async () => {
            await expect(app.getActiveSummary()).resolves.toBeNull();

            repository.getActive.mockResolvedValue(aNatillera());
            await expect(app.getActiveSummary()).resolves.toEqual(expect.objectContaining({ id: 'natillera-1' }));
        });

        it('gives every natillera', async () => {
            const natilleras = [aNatillera()];
            repository.getAll.mockResolvedValue(natilleras);

            await expect(app.getAll()).resolves.toBe(natilleras);
        });
    });
});
