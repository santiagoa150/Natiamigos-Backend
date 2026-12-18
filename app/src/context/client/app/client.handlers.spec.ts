import { aClient } from '@test/support/builders';
import { mockOf } from '@test/support/unit';
import { ClientApp } from './client.app';
import { RegisterClientCommandHandler } from './command/register-client.command-handler';
import { RegisterClientCommand } from './command/register-client.command';
import { UpdateClientCommandHandler } from './command/update-client.command-handler';
import { UpdateClientCommand } from './command/update-client.command';
import { GetClientQueryHandler } from './query/get-client.query-handler';
import { GetClientQuery } from './query/get-client.query';
import { GetClientsByIdsQueryHandler } from './query/get-clients-by-ids.query-handler';
import { GetClientsByIdsQuery } from './query/get-clients-by-ids.query';
import { GetClientsQueryHandler } from './query/get-clients.query-handler';
import { GetClientsQuery } from './query/get-clients.query';
import { GetExistingClientIdsQueryHandler } from './query/get-existing-client-ids.query-handler';
import { GetExistingClientIdsQuery } from './query/get-existing-client-ids.query';

describe('client handlers', () => {
    const app = mockOf<ClientApp>('register', 'update', 'getById', 'getByIds', 'search', 'getExistingIds');
    const clientApp = app as unknown as ClientApp;

    it.each([
        [
            'RegisterClient',
            () => new RegisterClientCommandHandler(clientApp).execute(new RegisterClientCommand('Ana', null, true)),
            app.register,
            ['Ana', null, true],
        ],
        [
            'UpdateClient',
            () => new UpdateClientCommandHandler(clientApp).execute(new UpdateClientCommand('c', 'Ana', '300')),
            app.update,
            ['c', 'Ana', '300'],
        ],
        ['GetClient', () => new GetClientQueryHandler(clientApp).execute(new GetClientQuery('c')), app.getById, ['c']],
        [
            'GetClients',
            () => new GetClientsQueryHandler(clientApp).execute(new GetClientsQuery(1, 20, { search: 'a' })),
            app.search,
            [1, 20, { search: 'a' }],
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

    it('GetClientsByIds gives other contexts a summary of each client', async () => {
        app.getByIds.mockResolvedValue([aClient('client-1', 'Ana', null)]);

        await expect(
            new GetClientsByIdsQueryHandler(clientApp).execute(new GetClientsByIdsQuery(['client-1'])),
        ).resolves.toEqual([{ id: 'client-1', name: 'Ana', phone: null }]);
    });
});
