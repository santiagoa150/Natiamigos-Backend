import { mockOf } from '@test/support/unit';
import { CloseRaffleSelectionCommandHandler } from './command/close-raffle-selection.command-handler';
import { CloseRaffleSelectionCommand } from './command/close-raffle-selection.command';
import { FinishRaffleCommandHandler } from './command/finish-raffle.command-handler';
import { FinishRaffleCommand } from './command/finish-raffle.command';
import { StartRaffleCommandHandler } from './command/start-raffle.command-handler';
import { StartRaffleCommand } from './command/start-raffle.command';
import { GetRaffleQueryHandler } from './query/get-raffle.query-handler';
import { GetRaffleQuery } from './query/get-raffle.query';
import { GetRafflesQueryHandler } from './query/get-raffles.query-handler';
import { GetRafflesQuery } from './query/get-raffles.query';
import { NatilleraHasOpenRaffleQueryHandler } from './query/natillera-has-open-raffle.query-handler';
import { NatilleraHasOpenRaffleQuery } from './query/natillera-has-open-raffle.query';
import { RaffleApp } from './raffle.app';

describe('raffle handlers', () => {
    const app = mockOf<RaffleApp>('start', 'closeSelection', 'finish', 'getByNatillera', 'getDetail', 'hasOpen');
    const raffleApp = app as unknown as RaffleApp;
    const start = { startDate: '2026-03-01', drawDate: '2026-03-28', shortClientIds: ['c'] };

    it.each([
        [
            'StartRaffle',
            () => new StartRaffleCommandHandler(raffleApp).execute(new StartRaffleCommand('n', start, 'u')),
            app.start,
            ['n', start, 'u'],
        ],
        [
            'CloseRaffleSelection',
            () =>
                new CloseRaffleSelectionCommandHandler(raffleApp).execute(
                    new CloseRaffleSelectionCommand('n', 'r', 'u'),
                ),
            app.closeSelection,
            ['n', 'r', 'u'],
        ],
        [
            'FinishRaffle',
            () => new FinishRaffleCommandHandler(raffleApp).execute(new FinishRaffleCommand('n', 'r', 100, 'u')),
            app.finish,
            ['n', 'r', 100, 'u'],
        ],
        [
            'GetRaffles',
            () => new GetRafflesQueryHandler(raffleApp).execute(new GetRafflesQuery('n')),
            app.getByNatillera,
            ['n'],
        ],
        [
            'GetRaffle',
            () => new GetRaffleQueryHandler(raffleApp).execute(new GetRaffleQuery('n', 'r')),
            app.getDetail,
            ['n', 'r'],
        ],
        [
            'NatilleraHasOpenRaffle',
            () => new NatilleraHasOpenRaffleQueryHandler(raffleApp).execute(new NatilleraHasOpenRaffleQuery('n')),
            app.hasOpen,
            ['n'],
        ],
    ])('%s delegates to RaffleApp', async (_name, run, method: jest.Mock, args) => {
        method.mockResolvedValue('result');

        await expect(run()).resolves.toBe('result');
        expect(method).toHaveBeenCalledWith(...args);
    });
});
