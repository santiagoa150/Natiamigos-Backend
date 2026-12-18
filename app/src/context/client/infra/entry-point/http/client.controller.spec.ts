import type { CommandBus } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import { aClient } from '@test/support/builders';
import { exceptionOf, fakeBus } from '@test/support/unit';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { UserHasSystemModuleQuery } from '../../../../system-module/app/query/user-has-system-module.query';
import { RegisterClientCommand } from '../../../app/command/register-client.command';
import { UpdateClientCommand } from '../../../app/command/update-client.command';
import { GetClientQuery } from '../../../app/query/get-client.query';
import { GetClientsQuery } from '../../../app/query/get-clients.query';
import { ClientController } from './client.controller';

describe('ClientController', () => {
    const client = aClient();
    const response = { id: 'client-1', name: 'Ana Pérez', phone: '3001234567' };
    const request = { user: { sub: 'user-1', email: 'ana@natiamigos.test' } } as AuthenticatedRequest;
    let hasNatilleraModule: boolean;
    const commands = fakeBus<CommandBus>()
        .on(RegisterClientCommand, () => client)
        .on(UpdateClientCommand, () => client);
    const queries = fakeBus()
        .on(GetClientsQuery, () => ({ items: [client], total: 1, page: 1, pageSize: 20 }))
        .on(GetClientQuery, () => client)
        .on(UserHasSystemModuleQuery, () => hasNatilleraModule);
    const controller = new ClientController(commands, queries);

    beforeEach(() => {
        hasNatilleraModule = true;
        commands.execute.mockClear();
        queries.execute.mockClear();
    });

    it('searches clients', async () => {
        expect(await controller.search({ page: 1, pageSize: 20, search: 'ana', natilleraId: 'natillera-1' })).toEqual({
            items: [response],
            total: 1,
            page: 1,
            pageSize: 20,
        });
        expect(queries.sent(GetClientsQuery)[0]).toEqual(
            new GetClientsQuery(1, 20, { search: 'ana', natilleraId: 'natillera-1' }),
        );
    });

    it('gives a client', async () => {
        expect(await controller.getById('client-1')).toEqual(response);
    });

    it('registers a client without joining the natillera unless asked', async () => {
        expect(await controller.register({ name: 'Ana', phone: null }, request)).toEqual(response);
        expect(commands.sent(RegisterClientCommand)[0]).toEqual(new RegisterClientCommand('Ana', null, false));
        expect(queries.execute).not.toHaveBeenCalled();
    });

    it('registers a client into the natillera when the user manages natilleras', async () => {
        await controller.register({ name: 'Ana', joinActiveNatillera: true }, request);

        expect(queries.sent(UserHasSystemModuleQuery)[0]).toEqual(
            new UserHasSystemModuleQuery('user-1', ['NATILLERA']),
        );
        expect(commands.sent(RegisterClientCommand)[0].joinActiveNatillera).toBe(true);
    });

    it('does not let a user without the natillera module add clients to it', async () => {
        hasNatilleraModule = false;

        const error = await exceptionOf(() => controller.register({ name: 'Ana', joinActiveNatillera: true }, request));

        expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
        expect(commands.execute).not.toHaveBeenCalled();
    });

    it('updates a client', async () => {
        expect(await controller.update('client-1', { name: 'Ana', phone: '300' })).toEqual(response);
        expect(commands.sent(UpdateClientCommand)[0]).toEqual(new UpdateClientCommand('client-1', 'Ana', '300'));
    });
});
