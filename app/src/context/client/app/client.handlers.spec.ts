import { aClient } from '@test/support/builders';
import { mockOf } from '@test/support/unit';
import { ClientApp } from './client.app';
import { RegisterClientCommandHandler } from './command/register-client.command-handler';
import { RegisterClientCommand } from './command/register-client.command';
import { UpdateClientCommandHandler } from './command/update-client.command-handler';
import { UpdateClientCommand } from './command/update-client.command';
import { GetClientDependentsQueryHandler } from './query/get-client-dependents.query-handler';
import { GetClientDependentsQuery } from './query/get-client-dependents.query';
import { GetClientHoldersQueryHandler } from './query/get-client-holders.query-handler';
import { GetClientHoldersQuery } from './query/get-client-holders.query';
import { GetClientQueryHandler } from './query/get-client.query-handler';
import { GetClientQuery } from './query/get-client.query';
import { GetClientsByIdsQueryHandler } from './query/get-clients-by-ids.query-handler';
import { GetClientsByIdsQuery } from './query/get-clients-by-ids.query';
import { GetClientsQueryHandler } from './query/get-clients.query-handler';
import { GetClientsQuery } from './query/get-clients.query';
import { GetExistingClientIdsQueryHandler } from './query/get-existing-client-ids.query-handler';
import { GetExistingClientIdsQuery } from './query/get-existing-client-ids.query';

describe('client handlers', () => {
    const app = mockOf<ClientApp>(
        'register',
        'update',
        'getById',
        'getByIds',
        'getDependents',
        'getHolders',
        'search',
        'getExistingIds',
    );
    const clientApp = app as unknown as ClientApp;

    it.each([
        [
            'RegisterClient',
            () =>
                new RegisterClientCommandHandler(clientApp).execute(new RegisterClientCommand('Ana', null, true, 'h')),
            app.register,
            ['Ana', null, true, 'h'],
        ],
        [
            'UpdateClient',
            () => new UpdateClientCommandHandler(clientApp).execute(new UpdateClientCommand('c', 'Ana', '300', null)),
            app.update,
            ['c', 'Ana', '300', null],
        ],
        ['GetClient', () => new GetClientQueryHandler(clientApp).execute(new GetClientQuery('c')), app.getById, ['c']],
        [
            'GetClients',
            () => new GetClientsQueryHandler(clientApp).execute(new GetClientsQuery(1, 20, { search: 'a' })),
            app.search,
            [1, 20, { search: 'a' }],
        ],
        [
            'GetClientHolders',
            () => new GetClientHoldersQueryHandler(clientApp).execute(new GetClientHoldersQuery([])),
            app.getHolders,
            [[]],
        ],
        [
            'GetExistingClientIds',
            () => new GetExistingClientIdsQueryHandler(clientApp).execute(new GetExistingClientIdsQuery(['c'])),
            app.getExistingIds,
            [['c']],
        ],
    ])('%s delegates to ClientApp', async (_name, run, method: jest.Mock, args) => {
        method.mockResolvedValue('result');

        await expect(run()).resolves.toBe('result');
        expect(method).toHaveBeenCalledWith(...args);
    });

    it('GetClientsByIds gives other contexts a summary of each client, with its holder', async () => {
        const holder = aClient('client-1', 'Ana', null);
        app.getByIds.mockResolvedValue([
            holder,
            aClient('client-2', 'Luis', '3001234567', 'client-1'),
            aClient('client-3', 'Sol', null, 'client-9'),
        ]);
        app.getHolders.mockResolvedValue(new Map([['client-1', holder]]));

        await expect(
            new GetClientsByIdsQueryHandler(clientApp).execute(new GetClientsByIdsQuery(['client-1', 'client-2'])),
        ).resolves.toEqual([
            { id: 'client-1', name: 'Ana', phone: null, holder: null },
            { id: 'client-2', name: 'Luis', phone: '3001234567', holder: { id: 'client-1', name: 'Ana' } },
            { id: 'client-3', name: 'Sol', phone: null, holder: null },
        ]);
    });

    it('GetClientDependents gives other contexts a summary of each dependent', async () => {
        const holder = aClient('client-1', 'Ana', null);
        app.getDependents.mockResolvedValue([aClient('client-2', 'Luis', null, 'client-1')]);
        app.getHolders.mockResolvedValue(new Map([['client-1', holder]]));

        await expect(
            new GetClientDependentsQueryHandler(clientApp).execute(new GetClientDependentsQuery('client-1')),
        ).resolves.toEqual([{ id: 'client-2', name: 'Luis', phone: null, holder: { id: 'client-1', name: 'Ana' } }]);
        expect(app.getDependents).toHaveBeenCalledWith('client-1');
    });
});
