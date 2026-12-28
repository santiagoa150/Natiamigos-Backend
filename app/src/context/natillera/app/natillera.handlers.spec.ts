import { TERMS } from '@test/support/builders';
import { mockOf } from '@test/support/unit';
import { AddClientToActiveNatilleraCommandHandler } from './command/add-client-to-active-natillera.command-handler';
import { AddClientToActiveNatilleraCommand } from './command/add-client-to-active-natillera.command';
import { CreateNatilleraCommandHandler } from './command/create-natillera.command-handler';
import { CreateNatilleraCommand } from './command/create-natillera.command';
import { FinishNatilleraCommandHandler } from './command/finish-natillera.command-handler';
import { FinishNatilleraCommand } from './command/finish-natillera.command';
import { RemoveClientFromActiveNatilleraCommandHandler } from './command/remove-client-from-active-natillera.command-handler';
import { RemoveClientFromActiveNatilleraCommand } from './command/remove-client-from-active-natillera.command';
import { natilleraClientLockKey } from './natillera-client.lock';
import { natilleraRafflesLockKey } from './natillera-raffles.lock';
import { NatilleraApp } from './natillera.app';
import { EnsureActiveNatilleraAcceptsClientQueryHandler } from './query/ensure-active-natillera-accepts-client.query-handler';
import { EnsureActiveNatilleraAcceptsClientQuery } from './query/ensure-active-natillera-accepts-client.query';
import { EnsureNatilleraAcceptsContributionQueryHandler } from './query/ensure-natillera-accepts-contribution.query-handler';
import { EnsureNatilleraAcceptsContributionQuery } from './query/ensure-natillera-accepts-contribution.query';
import { GetActiveNatilleraSummaryQueryHandler } from './query/get-active-natillera-summary.query-handler';
import { GetNatilleraClientIdsQueryHandler } from './query/get-natillera-client-ids.query-handler';
import { GetNatilleraClientIdsQuery } from './query/get-natillera-client-ids.query';
import { GetNatilleraSummaryQueryHandler } from './query/get-natillera-summary.query-handler';
import { GetNatilleraYearsMissingHolderQueryHandler } from './query/get-natillera-years-missing-holder.query-handler';
import { GetNatilleraYearsMissingHolderQuery } from './query/get-natillera-years-missing-holder.query';
import { GetNatilleraSummaryQuery } from './query/get-natillera-summary.query';
import { GetNatillerasQueryHandler } from './query/get-natilleras.query-handler';

describe('natillera handlers', () => {
    const app = mockOf<NatilleraApp>(
        'create',
        'finish',
        'addClientToActive',
        'removeClientFromActive',
        'ensureActiveAcceptsClient',
        'ensureAcceptsContribution',
        'getActiveSummary',
        'getClientIds',
        'getSummary',
        'getYearsMissingHolder',
        'getAll',
    );
    const natilleraApp = app as unknown as NatilleraApp;

    it.each([
        [
            'CreateNatillera',
            () =>
                new CreateNatilleraCommandHandler(natilleraApp).execute(
                    new CreateNatilleraCommand(2026, TERMS, ['c'], 'ACTIVE'),
                ),
            app.create,
            [2026, TERMS, ['c'], 'ACTIVE'],
        ],
        [
            'FinishNatillera',
            () => new FinishNatilleraCommandHandler(natilleraApp).execute(new FinishNatilleraCommand(2026)),
            app.finish,
            [2026],
        ],
        [
            'AddClientToActiveNatillera',
            () =>
                new AddClientToActiveNatilleraCommandHandler(natilleraApp).execute(
                    new AddClientToActiveNatilleraCommand('c'),
                ),
            app.addClientToActive,
            ['c'],
        ],
        [
            'RemoveClientFromActiveNatillera',
            () =>
                new RemoveClientFromActiveNatilleraCommandHandler(natilleraApp).execute(
                    new RemoveClientFromActiveNatilleraCommand('c'),
                ),
            app.removeClientFromActive,
            ['c'],
        ],
        [
            'EnsureActiveNatilleraAcceptsClient',
            () =>
                new EnsureActiveNatilleraAcceptsClientQueryHandler(natilleraApp).execute(
                    new EnsureActiveNatilleraAcceptsClientQuery('c', 'h'),
                ),
            app.ensureActiveAcceptsClient,
            ['c', 'h'],
        ],
        [
            'EnsureNatilleraAcceptsContribution',
            () =>
                new EnsureNatilleraAcceptsContributionQueryHandler(natilleraApp).execute(
                    new EnsureNatilleraAcceptsContributionQuery('n', 'c'),
                ),
            app.ensureAcceptsContribution,
            ['n', 'c'],
        ],
        [
            'GetActiveNatilleraSummary',
            () => new GetActiveNatilleraSummaryQueryHandler(natilleraApp).execute(),
            app.getActiveSummary,
            [],
        ],
        [
            'GetNatilleraClientIds',
            () => new GetNatilleraClientIdsQueryHandler(natilleraApp).execute(new GetNatilleraClientIdsQuery('n')),
            app.getClientIds,
            ['n'],
        ],
        [
            'GetNatilleraSummary',
            () => new GetNatilleraSummaryQueryHandler(natilleraApp).execute(new GetNatilleraSummaryQuery('n')),
            app.getSummary,
            ['n'],
        ],
        [
            'GetNatilleraYearsMissingHolder',
            () =>
                new GetNatilleraYearsMissingHolderQueryHandler(natilleraApp).execute(
                    new GetNatilleraYearsMissingHolderQuery('c', 'h'),
                ),
            app.getYearsMissingHolder,
            ['c', 'h'],
        ],
        ['GetNatilleras', () => new GetNatillerasQueryHandler(natilleraApp).execute(), app.getAll, []],
    ])('%s delegates to NatilleraApp', async (_name, run, method: jest.Mock, args) => {
        method.mockResolvedValue('result');

        const result = await run();

        expect(method).toHaveBeenCalledWith(...args);
        if (result !== undefined) {
            expect(result).toBe('result');
        }
    });

    it('builds one lock key per natillera and client', () => {
        expect(natilleraClientLockKey('n1', 'c1')).toBe('natillera-client:n1:c1');
        expect(natilleraClientLockKey('n1', 'c2')).not.toBe(natilleraClientLockKey('n1', 'c1'));
    });

    it('builds one raffles lock key per natillera, apart from the client ones', () => {
        expect(natilleraRafflesLockKey('n1')).toBe('natillera-raffles:n1');
        expect(natilleraRafflesLockKey('n2')).not.toBe(natilleraRafflesLockKey('n1'));
    });
});
