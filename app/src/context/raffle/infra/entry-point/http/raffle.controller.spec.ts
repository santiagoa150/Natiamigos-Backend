import type { CommandBus } from '@nestjs/cqrs';
import { aRaffle, RAFFLE_SELECTION_CLOSED_AT, RAFFLE_STARTED_AT, RAFFLE_STARTED_BY } from '@test/support/builders';
import { fakeBus } from '@test/support/unit';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { CloseRaffleSelectionCommand } from '../../../app/command/close-raffle-selection.command';
import { FinishRaffleCommand } from '../../../app/command/finish-raffle.command';
import { StartRaffleCommand } from '../../../app/command/start-raffle.command';
import { GetRaffleQuery } from '../../../app/query/get-raffle.query';
import { GetRafflesQuery } from '../../../app/query/get-raffles.query';
import { RaffleController } from './raffle.controller';

const REQUEST = { user: { sub: 'user-2', email: 'a@b.co' } } as AuthenticatedRequest;
const FINISHED_AT = new Date('2026-03-28T20:00:00.000Z');
const IN_PROGRESS = {
    id: 'raffle-1',
    natilleraId: 'natillera-1',
    startDate: '2026-03-01',
    drawDate: '2026-03-28',
    status: 'IN_PROGRESS',
    ticketBooks: 9,
    ticketPrice: 20_000,
    collected: 18_000_000,
    clients: 3,
    ticketsPerClient: 300,
    homogeneous: true,
    shortClientIds: [],
    assignedTickets: 900,
    profit: null,
    createdAt: RAFFLE_STARTED_AT.toISOString(),
    createdBy: RAFFLE_STARTED_BY,
    selectionClosedAt: RAFFLE_SELECTION_CLOSED_AT.toISOString(),
    selectionClosedBy: RAFFLE_STARTED_BY,
    finishedAt: null,
    finishedBy: null,
};

describe('RaffleController', () => {
    const finished = aRaffle({ status: 'FINISHED', profit: 9_000_000, finishedAt: FINISHED_AT, finishedBy: 'user-2' });
    const selecting = aRaffle({
        status: 'SELECTING_NUMBERS',
        assignedTickets: 0,
        selectionClosedAt: null,
        selectionClosedBy: null,
    });
    const commands = fakeBus<CommandBus>()
        .on(StartRaffleCommand, () => selecting)
        .on(CloseRaffleSelectionCommand, () => aRaffle())
        .on(FinishRaffleCommand, () => finished);
    const participants = [
        { clientId: 'client-2', name: 'Ana', holder: null, tickets: 300 },
        { clientId: 'client-1', name: null, holder: { id: 'client-2', name: 'Ana' }, tickets: 300 },
    ];
    const queries = fakeBus()
        .on(GetRafflesQuery, () => [aRaffle()])
        .on(GetRaffleQuery, () => ({ raffle: aRaffle(), participants }));
    const controller = new RaffleController(commands, queries);

    it('lists the raffles of a natillera', async () => {
        expect(await controller.getAll('natillera-1')).toEqual([IN_PROGRESS]);
        expect(queries.sent(GetRafflesQuery)[0].natilleraId).toBe('natillera-1');
    });

    it('gives a raffle with its participants', async () => {
        expect(await controller.getOne('natillera-1', 'raffle-1')).toEqual({ ...IN_PROGRESS, participants });
        expect(queries.sent(GetRaffleQuery)[0]).toEqual(new GetRaffleQuery('natillera-1', 'raffle-1'));
    });

    it('starts a raffle on behalf of the authenticated user', async () => {
        const body = { startDate: '2026-03-01', drawDate: '2026-03-28', ticketBooks: 5, shortClientIds: ['client-1'] };

        expect(await controller.start('natillera-1', body, REQUEST)).toEqual({
            ...IN_PROGRESS,
            status: 'SELECTING_NUMBERS',
            assignedTickets: 0,
            selectionClosedAt: null,
            selectionClosedBy: null,
        });
        expect(commands.sent(StartRaffleCommand)[0]).toEqual(
            new StartRaffleCommand(
                'natillera-1',
                {
                    startDate: '2026-03-01',
                    drawDate: '2026-03-28',
                    ticketBooks: 5,
                    ticketPrice: undefined,
                    shortClientIds: ['client-1'],
                },
                'user-2',
            ),
        );
    });

    it('passes a missing body to the domain to reject', async () => {
        await controller.start('natillera-1', undefined as never, REQUEST);

        expect(commands.sent(StartRaffleCommand).at(-1)?.start).toEqual({
            startDate: undefined,
            drawDate: undefined,
            ticketBooks: undefined,
            ticketPrice: undefined,
            shortClientIds: undefined,
        });
    });

    it('closes the selection of a raffle on behalf of the authenticated user', async () => {
        expect(await controller.closeSelection('natillera-1', 'raffle-1', REQUEST)).toEqual(IN_PROGRESS);
        expect(commands.sent(CloseRaffleSelectionCommand)[0]).toEqual(
            new CloseRaffleSelectionCommand('natillera-1', 'raffle-1', 'user-2'),
        );
    });

    it('finishes a raffle on behalf of the authenticated user', async () => {
        expect(await controller.finish('natillera-1', 'raffle-1', { profit: 9_000_000 }, REQUEST)).toEqual({
            ...IN_PROGRESS,
            status: 'FINISHED',
            profit: 9_000_000,
            finishedAt: FINISHED_AT.toISOString(),
            finishedBy: 'user-2',
        });
        expect(commands.sent(FinishRaffleCommand)[0]).toEqual(
            new FinishRaffleCommand('natillera-1', 'raffle-1', 9_000_000, 'user-2'),
        );
    });

    it('passes a missing finish body to the domain to reject', async () => {
        await controller.finish('natillera-1', 'raffle-1', undefined as never, REQUEST);

        expect(commands.sent(FinishRaffleCommand).at(-1)?.profit).toBeUndefined();
    });
});
