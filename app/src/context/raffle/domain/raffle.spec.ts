import { HttpStatus } from '@nestjs/common';
import {
    aRaffle,
    RAFFLE_DISTRIBUTION,
    RAFFLE_SELECTION_CLOSED_AT,
    RAFFLE_STARTED_AT,
    RAFFLE_STARTED_BY,
} from '@test/support/builders';
import { syncExceptionOf } from '@test/support/unit';
import { RaffleErrorCodes } from './error/raffle-error.constant';
import { Raffle, TICKETS_PER_BOOK } from './raffle';
import type { RafflePlan } from './raffle';

const PLAN: RafflePlan = { startDate: '2026-03-01', drawDate: '2026-03-28', ticketBooks: 9, ticketPrice: 20_000 };
const CLIENTS = ['client-1', 'client-2', 'client-3'];
const STARTED_AT = new Date('2026-03-01T15:00:00.000Z');
const CLOSED_AT = new Date('2026-03-06T15:00:00.000Z');
const FINISHED_AT = new Date('2026-03-28T20:00:00.000Z');

function selecting(): Raffle {
    return aRaffle({ status: 'SELECTING_NUMBERS', selectionClosedAt: null, selectionClosedBy: null });
}

describe('Raffle', () => {
    describe('start', () => {
        it('starts selecting numbers, with a new id, its plan, its clients and who started it', () => {
            const raffle = Raffle.start('natillera-1', PLAN, CLIENTS, 'user-2', STARTED_AT);

            expect(raffle.id.toString()).toEqual(expect.any(String));
            expect(raffle.natilleraId.toString()).toBe('natillera-1');
            expect(raffle.startDate.toString()).toBe('2026-03-01');
            expect(raffle.drawDate.toString()).toBe('2026-03-28');
            expect(raffle.status.isSelectingNumbers()).toBe(true);
            expect(raffle.ticketBooks.toNumber()).toBe(9);
            expect(raffle.ticketPrice.toNumber()).toBe(20_000);
            expect(raffle.distribution.ticketsPerClient.toNumber()).toBe(300);
            expect(raffle.distribution.homogeneous).toBe(true);
            expect(raffle.distribution.participants.map((each) => each.clientId.toString())).toEqual(CLIENTS);
            expect(raffle.assignedTickets.toNumber()).toBe(0);
            expect(raffle.pendingTickets).toBe(900);
            expect(raffle.profit).toBeNull();
            expect(raffle.createdAt.toDate()).toBe(STARTED_AT);
            expect(raffle.createdBy.toString()).toBe('user-2');
            expect(raffle.selectionClosedAt).toBeNull();
            expect(raffle.selectionClosedBy).toBeNull();
            expect(raffle.finishedAt).toBeNull();
            expect(raffle.finishedBy).toBeNull();
        });

        it('starts now when no moment is given', () => {
            const before = Date.now();

            const startedAt = Raffle.start('natillera-1', PLAN, CLIENTS, 'user-2').createdAt.toDate().getTime();

            expect(startedAt).toBeGreaterThanOrEqual(before);
            expect(startedAt).toBeLessThanOrEqual(Date.now());
        });

        it('can be drawn the day it starts', () => {
            const raffle = Raffle.start('natillera-1', { ...PLAN, drawDate: '2026-03-01' }, CLIENTS, 'user-2');

            expect(raffle.drawDate.toString()).toBe('2026-03-01');
        });

        it('is not drawn before it starts', () => {
            const error = syncExceptionOf(() =>
                Raffle.start('natillera-1', { ...PLAN, drawDate: '2026-02-28' }, CLIENTS, 'user-2'),
            );

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('before the start date');
        });

        it.each([
            ['start date', { startDate: '2026-02-30' }],
            ['draw date', { drawDate: undefined }],
            ['ticket books', { ticketBooks: 0 }],
            ['ticket price', { ticketPrice: -5 }],
        ])('rejects a plan whose %s is not valid', (field, change) => {
            const error = syncExceptionOf(() => Raffle.start('natillera-1', { ...PLAN, ...change }, CLIENTS, 'user-2'));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain(field);
        });

        it('gives one ticket less to the clients chosen when the tickets do not split evenly', () => {
            const clients = Array.from({ length: 22 }, (_, index) => `client-${index + 1}`);

            const raffle = Raffle.start(
                'natillera-1',
                { ...PLAN, shortClientIds: ['client-4', 'client-9'] },
                clients,
                'user-2',
            );

            expect(raffle.tickets).toBe(900);
            expect(raffle.distribution.ticketsPerClient.toNumber()).toBe(41);
            expect(raffle.distribution.homogeneous).toBe(false);
            expect(raffle.distribution.shortClientIds).toEqual(['client-4', 'client-9']);
        });
    });

    it('collects what every ticket of its books sells for', () => {
        expect(TICKETS_PER_BOOK).toBe(100);
        expect(aRaffle({ ticketBooks: 9, ticketPrice: 20_000 }).collected).toBe(18_000_000);
    });

    it('is created from stored data, finished or not', () => {
        const inProgress = aRaffle();
        expect(inProgress.status.isInProgress()).toBe(true);
        expect(inProgress.createdAt.toDate()).toBe(RAFFLE_STARTED_AT);
        expect(inProgress.createdBy.toString()).toBe(RAFFLE_STARTED_BY);
        expect(inProgress.selectionClosedAt?.toDate()).toBe(RAFFLE_SELECTION_CLOSED_AT);
        expect(inProgress.selectionClosedBy?.toString()).toBe(RAFFLE_STARTED_BY);
        expect(inProgress.distribution.participants).toHaveLength(RAFFLE_DISTRIBUTION.participants.length);
        expect(inProgress.profit).toBeNull();

        const finished = aRaffle({
            status: 'FINISHED',
            profit: 9_000_000,
            finishedAt: FINISHED_AT,
            finishedBy: 'user-3',
        });
        expect(finished.status.isFinished()).toBe(true);
        expect(finished.profit?.toNumber()).toBe(9_000_000);
        expect(finished.finishedAt?.toDate()).toBe(FINISHED_AT);
        expect(finished.finishedBy?.toString()).toBe('user-3');
    });

    describe('closeSelection', () => {
        it('goes in progress, recording when and by whom', () => {
            const raffle = selecting();

            raffle.closeSelection('user-3', CLOSED_AT);

            expect(raffle.status.isInProgress()).toBe(true);
            expect(raffle.selectionClosedAt?.toDate()).toBe(CLOSED_AT);
            expect(raffle.selectionClosedBy?.toString()).toBe('user-3');
        });

        it('closes now when no moment is given', () => {
            const raffle = selecting();
            const before = Date.now();

            raffle.closeSelection('user-3');

            expect(raffle.selectionClosedAt?.toDate().getTime()).toBeGreaterThanOrEqual(before);
        });

        it('cannot close the selection while some numbers are not assigned', () => {
            const raffle = aRaffle({
                status: 'SELECTING_NUMBERS',
                assignedTickets: 899,
                selectionClosedAt: null,
                selectionClosedBy: null,
            });

            const error = syncExceptionOf(() => raffle.closeSelection('user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.numbersPending);
            expect(error.message).toContain('has 1 of its 900 numbers not assigned');
            expect(raffle.status.isSelectingNumbers()).toBe(true);
            expect(raffle.selectionClosedAt).toBeNull();
        });

        it('cannot be loaded with more numbers assigned than tickets', () => {
            const error = syncExceptionOf(() => aRaffle({ ticketBooks: 1, assignedTickets: 101 }));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('between 0 and 100');
        });

        it('cannot close a selection that is already closed', () => {
            const raffle = aRaffle();

            const error = syncExceptionOf(() => raffle.closeSelection('user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.selectionClosed);
            expect(raffle.selectionClosedAt?.toDate()).toBe(RAFFLE_SELECTION_CLOSED_AT);
        });

        it('cannot close the selection of a finished raffle', () => {
            const raffle = aRaffle({ status: 'FINISHED', profit: 1, finishedAt: FINISHED_AT, finishedBy: 'user-3' });

            const error = syncExceptionOf(() => raffle.closeSelection('user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleFinished);
        });
    });

    describe('finish', () => {
        it('finishes with its profit, when and by whom', () => {
            const raffle = aRaffle();

            raffle.finish(9_000_000, 'user-3', FINISHED_AT);

            expect(raffle.status.isFinished()).toBe(true);
            expect(raffle.profit?.toNumber()).toBe(9_000_000);
            expect(raffle.finishedAt?.toDate()).toBe(FINISHED_AT);
            expect(raffle.finishedBy?.toString()).toBe('user-3');
        });

        it('finishes now when no moment is given', () => {
            const raffle = aRaffle();
            const before = Date.now();

            raffle.finish(0, 'user-3');

            expect(raffle.finishedAt?.toDate().getTime()).toBeGreaterThanOrEqual(before);
        });

        it('does not earn more than it collects', () => {
            const raffle = aRaffle();

            const error = syncExceptionOf(() => raffle.finish(18_000_001, 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(raffle.status.isInProgress()).toBe(true);
            expect(raffle.profit).toBeNull();
        });

        it('cannot finish while it still selects numbers', () => {
            const raffle = selecting();

            const error = syncExceptionOf(() => raffle.finish(1, 'user-3'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleSelectingNumbers);
            expect(raffle.status.isSelectingNumbers()).toBe(true);
            expect(raffle.profit).toBeNull();
        });

        it('cannot finish twice', () => {
            const raffle = aRaffle({ status: 'FINISHED', profit: 1, finishedAt: FINISHED_AT, finishedBy: 'user-3' });

            const error = syncExceptionOf(() => raffle.finish(2, 'user-4'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(RaffleErrorCodes.raffleFinished);
            expect(raffle.profit?.toNumber()).toBe(1);
        });
    });
});
