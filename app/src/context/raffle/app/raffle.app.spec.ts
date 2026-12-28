import { HttpStatus } from '@nestjs/common';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aRaffle } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import { natilleraRafflesLockKey } from '../../natillera/app/natillera-raffles.lock';
import { GetNatilleraSummaryQuery } from '../../natillera/app/query/get-natillera-summary.query';
import type { NatilleraSummary } from '../../natillera/app/query/get-natillera-summary.query';
import { RaffleErrorCodes } from '../domain/error/raffle-error.constant';
import type { RaffleRepository } from '../domain/port/raffle.repository';
import { RaffleApp } from './raffle.app';

const NATILLERA: NatilleraSummary = {
    id: 'natillera-1',
    year: 2026,
    status: 'ACTIVE',
    minimumMonthlyContribution: 50_000,
    ticketBooksPerRaffle: 9,
    ticketPrice: 20_000,
    clientIds: ['client-1', 'client-2', 'client-3'],
};
const DATES = { startDate: '2026-03-01', drawDate: '2026-03-28' };

const SELECTING = { status: 'SELECTING_NUMBERS', selectionClosedAt: null, selectionClosedBy: null };

function selecting() {
    return aRaffle(SELECTING);
}

describe('RaffleApp', () => {
    let repository: Mocked<RaffleRepository>;
    let bus: FakeBus;
    let lock: Mocked<LockRepository>;
    let app: RaffleApp;

    beforeEach(() => {
        repository = mockOf<RaffleRepository>(
            'create',
            'closeSelection',
            'finish',
            'getById',
            'getByNatillera',
            'getOpen',
            'existsOpen',
        );
        repository.create.mockResolvedValue(true);
        repository.closeSelection.mockResolvedValue(true);
        repository.finish.mockResolvedValue(true);
        repository.getOpen.mockResolvedValue(null);
        bus = fakeBus().on(GetNatilleraSummaryQuery, (query) =>
            query.natilleraId === 'natillera-1' ? NATILLERA : null,
        );
        lock = mockOf<LockRepository>('runExclusive');
        lock.runExclusive.mockImplementation((_key: string, work: () => Promise<unknown>) => work());
        app = new RaffleApp(repository, bus as never, lock);
    });

    describe('getByNatillera', () => {
        it('gives the raffles of the natillera', async () => {
            const raffles = [aRaffle()];
            repository.getByNatillera.mockResolvedValue(raffles);

            await expect(app.getByNatillera('natillera-1')).resolves.toBe(raffles);
            expect(repository.getByNatillera).toHaveBeenCalledWith(new IdValueObject('natillera-1'));
        });

        it('fails when the natillera does not exist', async () => {
            const error = await exceptionOf(() => app.getByNatillera('natillera-9'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(repository.getByNatillera).not.toHaveBeenCalled();
        });
    });

    describe('getDetail', () => {
        it('gives the raffle with its participants, ordered by name', async () => {
            const raffle = aRaffle();
            repository.getById.mockResolvedValue(raffle);
            bus.on(GetClientsByIdsQuery, () => [
                { id: 'client-3', name: 'Ana', phone: null, holder: null },
                { id: 'client-1', name: 'Bea', phone: null, holder: { id: 'client-3', name: 'Ana' } },
                { id: 'client-2', name: 'Carla', phone: '3001234567', holder: null },
            ]);

            const detail = await app.getDetail('natillera-1', 'raffle-1');

            expect(detail.raffle).toBe(raffle);
            expect(bus.sent(GetClientsByIdsQuery)[0].ids).toEqual(['client-1', 'client-2', 'client-3']);
            expect(detail.participants).toEqual([
                { clientId: 'client-3', name: 'Ana', holder: null, tickets: 300 },
                { clientId: 'client-1', name: 'Bea', holder: { id: 'client-3', name: 'Ana' }, tickets: 300 },
                { clientId: 'client-2', name: 'Carla', holder: null, tickets: 300 },
            ]);
        });

        it('leaves the clients the client context no longer knows last, without a name', async () => {
            repository.getById.mockResolvedValue(aRaffle());
            bus.on(GetClientsByIdsQuery, () => [
                { id: 'client-2', name: 'Carla', phone: null, holder: null },
                { id: 'client-9', name: 'Not in the raffle', phone: null, holder: null },
            ]);

            const detail = await app.getDetail('natillera-1', 'raffle-1');

            expect(detail.participants).toEqual([
                { clientId: 'client-2', name: 'Carla', holder: null, tickets: 300 },
                { clientId: 'client-1', name: null, holder: null, tickets: 300 },
                { clientId: 'client-3', name: null, holder: null, tickets: 300 },
            ]);
        });

        it.each([
            ['does not exist', null],
            ['belongs to another natillera', aRaffle({ natilleraId: 'natillera-2' })],
        ])('fails when the raffle %s', async (_case, raffle) => {
            repository.getById.mockResolvedValue(raffle);

            const error = await exceptionOf(() => app.getDetail('natillera-1', 'raffle-1'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(bus.sent(GetClientsByIdsQuery)).toHaveLength(0);
        });
    });

    describe('start', () => {
        it('starts a raffle with the terms and the clients of the natillera, holding the lock', async () => {
            lock.runExclusive.mockImplementation(async (_key: string, work: () => Promise<unknown>) => {
                expect(bus.sent(GetNatilleraSummaryQuery)).toHaveLength(0);
                const result = await work();
                expect(repository.create).toHaveBeenCalled();
                return result;
            });

            const raffle = await app.start('natillera-1', DATES, 'user-2');

            expect(lock.runExclusive).toHaveBeenCalledWith(
                natilleraRafflesLockKey('natillera-1'),
                expect.any(Function),
            );
            expect(repository.create).toHaveBeenCalledWith(raffle);
            expect(raffle.natilleraId.toString()).toBe('natillera-1');
            expect(raffle.ticketBooks.toNumber()).toBe(9);
            expect(raffle.ticketPrice.toNumber()).toBe(20_000);
            expect(raffle.createdBy.toString()).toBe('user-2');
            expect(raffle.status.isSelectingNumbers()).toBe(true);
            expect(raffle.distribution.participants.map((each) => each.clientId.toString())).toEqual(
                NATILLERA.clientIds,
            );
            expect(raffle.distribution.ticketsPerClient.toNumber()).toBe(300);
        });

        it('starts a raffle with other ticket books and price than the natillera', async () => {
            const raffle = await app.start('natillera-1', { ...DATES, ticketBooks: 6, ticketPrice: 10_000 }, 'user-2');

            expect(raffle.ticketBooks.toNumber()).toBe(6);
            expect(raffle.ticketPrice.toNumber()).toBe(10_000);
            expect(raffle.distribution.ticketsPerClient.toNumber()).toBe(200);
        });

        it('copies the natillera terms given as null', async () => {
            const raffle = await app.start('natillera-1', { ...DATES, ticketBooks: null, ticketPrice: null }, 'user-2');

            expect(raffle.ticketBooks.toNumber()).toBe(9);
        });

        it('gives one ticket less to the clients chosen when the tickets do not split evenly', async () => {
            const raffle = await app.start(
                'natillera-1',
                { ...DATES, ticketBooks: 1, shortClientIds: ['client-2', 'client-3'] },
                'user-2',
            );

            expect(raffle.distribution.ticketsPerClient.toNumber()).toBe(34);
            expect(raffle.distribution.homogeneous).toBe(false);
            expect(raffle.distribution.shortClientIds).toEqual(['client-2', 'client-3']);
        });

        it('rejects clients with one less that the split does not need', async () => {
            const error = await exceptionOf(() =>
                app.start('natillera-1', { ...DATES, shortClientIds: ['client-1'] }, 'user-2'),
            );

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('fails when the natillera does not exist', async () => {
            const error = await exceptionOf(() => app.start('natillera-9', DATES, 'user-2'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('fails when the natillera is finished', async () => {
            bus.on(GetNatilleraSummaryQuery, () => ({ ...NATILLERA, status: 'FINISHED' }));

            const error = await exceptionOf(() => app.start('natillera-1', DATES, 'user-2'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.natilleraFinished);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('rejects a plan that is not valid', async () => {
            const error = await exceptionOf(() => app.start('natillera-1', { ...DATES, ticketBooks: 0 }, 'user-2'));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it.each([
            ['selects numbers', selecting()],
            ['is in progress', aRaffle()],
        ])('fails while another raffle %s', async (_case, open) => {
            repository.getOpen.mockResolvedValue(open);

            const error = await exceptionOf(() => app.start('natillera-1', DATES, 'user-2'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleInProgress);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('fails when another raffle starts at the same time', async () => {
            repository.create.mockResolvedValue(false);

            const error = await exceptionOf(() => app.start('natillera-1', DATES, 'user-2'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleInProgress);
        });
    });

    describe('closeSelection', () => {
        it('closes the selection of numbers, on behalf of the user', async () => {
            repository.getById.mockResolvedValue(selecting());

            const raffle = await app.closeSelection('natillera-1', 'raffle-1', 'user-3');

            expect(repository.getById).toHaveBeenCalledWith(new IdValueObject('raffle-1'));
            expect(repository.closeSelection).toHaveBeenCalledWith(raffle);
            expect(raffle.status.isInProgress()).toBe(true);
            expect(raffle.selectionClosedBy?.toString()).toBe('user-3');
        });

        it('fails when the raffle does not exist in the natillera', async () => {
            repository.getById.mockResolvedValue(null);

            const error = await exceptionOf(() => app.closeSelection('natillera-1', 'raffle-1', 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(repository.closeSelection).not.toHaveBeenCalled();
        });

        it('fails when its selection is already closed', async () => {
            repository.getById.mockResolvedValue(aRaffle());

            const error = await exceptionOf(() => app.closeSelection('natillera-1', 'raffle-1', 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.selectionClosed);
            expect(repository.closeSelection).not.toHaveBeenCalled();
        });

        it('fails while some numbers are not assigned', async () => {
            repository.getById.mockResolvedValue(aRaffle({ ...SELECTING, assignedTickets: 300 }));

            const error = await exceptionOf(() => app.closeSelection('natillera-1', 'raffle-1', 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.numbersPending);
            expect(repository.closeSelection).not.toHaveBeenCalled();
        });

        it('says why when another request closed it first', async () => {
            repository.getById.mockResolvedValueOnce(selecting()).mockResolvedValueOnce(aRaffle());
            repository.closeSelection.mockResolvedValue(false);

            const error = await exceptionOf(() => app.closeSelection('natillera-1', 'raffle-1', 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.selectionClosed);
            expect(repository.getById).toHaveBeenCalledTimes(2);
        });

        it('says why when a number was unassigned meanwhile', async () => {
            repository.getById
                .mockResolvedValueOnce(selecting())
                .mockResolvedValueOnce(aRaffle({ ...SELECTING, assignedTickets: 899 }));
            repository.closeSelection.mockResolvedValue(false);

            const error = await exceptionOf(() => app.closeSelection('natillera-1', 'raffle-1', 'user-3'));

            expect(error.code).toBe(RaffleErrorCodes.numbersPending);
        });

        it('still fails when the raffle reads as closable again', async () => {
            repository.getById.mockImplementation(() => Promise.resolve(selecting()));
            repository.closeSelection.mockResolvedValue(false);

            const error = await exceptionOf(() => app.closeSelection('natillera-1', 'raffle-1', 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.selectionClosed);
        });
    });

    describe('finish', () => {
        it('finishes the raffle with its profit, on behalf of the user', async () => {
            repository.getById.mockResolvedValue(aRaffle());

            const raffle = await app.finish('natillera-1', 'raffle-1', 9_000_000, 'user-3');

            expect(repository.getById).toHaveBeenCalledWith(new IdValueObject('raffle-1'));
            expect(repository.finish).toHaveBeenCalledWith(raffle);
            expect(raffle.status.isFinished()).toBe(true);
            expect(raffle.profit?.toNumber()).toBe(9_000_000);
            expect(raffle.finishedBy?.toString()).toBe('user-3');
        });

        it.each([
            ['does not exist', null],
            ['belongs to another natillera', aRaffle({ natilleraId: 'natillera-2' })],
        ])('fails when the raffle %s', async (_case, raffle) => {
            repository.getById.mockResolvedValue(raffle);

            const error = await exceptionOf(() => app.finish('natillera-1', 'raffle-1', 9_000_000, 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(repository.finish).not.toHaveBeenCalled();
        });

        it('fails while the raffle still selects numbers', async () => {
            repository.getById.mockResolvedValue(selecting());

            const error = await exceptionOf(() => app.finish('natillera-1', 'raffle-1', 9_000_000, 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleSelectingNumbers);
            expect(repository.finish).not.toHaveBeenCalled();
        });

        it('rejects a profit that is not valid', async () => {
            repository.getById.mockResolvedValue(aRaffle());

            const error = await exceptionOf(() => app.finish('natillera-1', 'raffle-1', -1, 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(repository.finish).not.toHaveBeenCalled();
        });

        it('fails when another request finished it first', async () => {
            repository.getById.mockResolvedValue(aRaffle());
            repository.finish.mockResolvedValue(false);

            const error = await exceptionOf(() => app.finish('natillera-1', 'raffle-1', 9_000_000, 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleFinished);
        });
    });

    it('tells whether a natillera has an open raffle', async () => {
        repository.existsOpen.mockResolvedValue(true);

        await expect(app.hasOpen('natillera-1')).resolves.toBe(true);
        expect(repository.existsOpen).toHaveBeenCalledWith(new IdValueObject('natillera-1'));
    });
});
