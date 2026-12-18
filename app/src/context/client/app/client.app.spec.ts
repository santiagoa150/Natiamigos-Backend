import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { aClient } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { AddClientToActiveNatilleraCommand } from '../../natillera/app/command/add-client-to-active-natillera.command';
import { EnsureActiveNatilleraAcceptsClientQuery } from '../../natillera/app/query/ensure-active-natillera-accepts-client.query';
import { GetNatilleraClientIdsQuery } from '../../natillera/app/query/get-natillera-client-ids.query';
import type { ClientRepository } from '../domain/port/client.repository';
import { ClientApp } from './client.app';

describe('ClientApp', () => {
    let repository: Mocked<ClientRepository>;
    let queries: FakeBus;
    let commands: FakeBus;
    let app: ClientApp;

    beforeEach(() => {
        repository = mockOf<ClientRepository>('create', 'update', 'getById', 'search', 'getByIds', 'getExistingIds');
        queries = fakeBus()
            .on(EnsureActiveNatilleraAcceptsClientQuery, () => undefined)
            .on(GetNatilleraClientIdsQuery, () => ['client-1']);
        commands = fakeBus().on(AddClientToActiveNatilleraCommand, () => undefined);
        app = new ClientApp(repository, queries as never, commands as never);
    });

    describe('register', () => {
        it('registers a client', async () => {
            const client = await app.register('Ana', '3001234567');

            expect(repository.create).toHaveBeenCalledWith(client);
            expect(queries.execute).not.toHaveBeenCalled();
            expect(commands.execute).not.toHaveBeenCalled();
        });

        it('registers a client into the active natillera, checking first that it fits', async () => {
            const client = await app.register('Ana', null, true);

            expect(queries.sent(EnsureActiveNatilleraAcceptsClientQuery)[0].clientId).toBe(client.id.toString());
            expect(commands.sent(AddClientToActiveNatilleraCommand)[0].clientId).toBe(client.id.toString());
        });

        it('does not register the client when the active natillera cannot take it', async () => {
            queries.on(EnsureActiveNatilleraAcceptsClientQuery, () => {
                throw new Exception('The natillera is full.', HttpStatus.CONFLICT);
            });

            await expect(app.register('Ana', null, true)).rejects.toThrow('The natillera is full.');
            expect(repository.create).not.toHaveBeenCalled();
        });

        it.each([
            ['an Exception', new Exception('The natillera is full.', HttpStatus.CONFLICT), 'The natillera is full.'],
            ['any other error', new Error('timeout'), 'timeout'],
        ])('reports a client registered without joining the natillera after %s', async (_case, failure, reason) => {
            commands.on(AddClientToActiveNatilleraCommand, () => {
                throw failure;
            });

            const error = await exceptionOf(() => app.register('Ana', null, true));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.message).toContain('was registered');
            expect(error.message).toContain(reason);
            expect(repository.create).toHaveBeenCalled();
        });
    });

    describe('update', () => {
        it('updates a client', async () => {
            repository.getById.mockResolvedValue(aClient());

            const client = await app.update('client-1', 'Ana Pérez', null);

            expect(client.name.toString()).toBe('Ana Pérez');
            expect(repository.update).toHaveBeenCalledWith(client);
        });

        it('fails for a client that does not exist', async () => {
            repository.getById.mockResolvedValue(null);

            expect((await exceptionOf(() => app.update('client-9', 'Ana'))).getStatus()).toBe(HttpStatus.NOT_FOUND);
        });
    });

    describe('search', () => {
        const page = { items: [], total: 0, page: 1, pageSize: 20 };

        beforeEach(() => {
            repository.search.mockResolvedValue(page);
        });

        it('searches every client by default', async () => {
            await expect(app.search(undefined, undefined, {})).resolves.toBe(page);

            expect(repository.search).toHaveBeenCalledWith(
                expect.objectContaining({
                    text: null,
                    ids: null,
                    pagination: expect.objectContaining({ page: 1 }) as unknown,
                }),
            );
        });

        it('searches the trimmed text among the clients of a natillera', async () => {
            await app.search(2, 10, { search: '  ana  ', natilleraId: 'natillera-1' });

            expect(repository.search).toHaveBeenCalledWith(expect.objectContaining({ text: 'ana', ids: ['client-1'] }));
        });

        it('ignores a blank search', async () => {
            await app.search(1, 10, { search: '   ' });

            expect(repository.search).toHaveBeenCalledWith(expect.objectContaining({ text: null }));
        });

        it('rejects a search text that is too long', async () => {
            expect((await exceptionOf(() => app.search(1, 10, { search: 'a'.repeat(101) }))).getStatus()).toBe(
                HttpStatus.BAD_REQUEST,
            );
        });

        it('fails for a natillera that does not exist', async () => {
            queries.on(GetNatilleraClientIdsQuery, () => null);

            expect((await exceptionOf(() => app.search(1, 10, { natilleraId: 'natillera-9' }))).getStatus()).toBe(
                HttpStatus.NOT_FOUND,
            );
        });
    });

    describe('reads', () => {
        it('gives a client by id', async () => {
            const client = aClient();
            repository.getById.mockResolvedValueOnce(client).mockResolvedValueOnce(null);

            await expect(app.getById('client-1')).resolves.toBe(client);
            expect((await exceptionOf(() => app.getById('client-9'))).getStatus()).toBe(HttpStatus.NOT_FOUND);
        });

        it('gives clients by ids without asking the database for none', async () => {
            const clients = [aClient()];
            repository.getByIds.mockResolvedValue(clients);

            await expect(app.getByIds([])).resolves.toEqual([]);
            await expect(app.getByIds(['client-1'])).resolves.toBe(clients);
            expect(repository.getByIds).toHaveBeenCalledTimes(1);
        });

        it('gives the existing ids without asking the database for none', async () => {
            repository.getExistingIds.mockResolvedValue(['client-1']);

            await expect(app.getExistingIds([])).resolves.toEqual([]);
            await expect(app.getExistingIds(['client-1', 'client-9'])).resolves.toEqual(['client-1']);
            expect(repository.getExistingIds).toHaveBeenCalledTimes(1);
        });
    });
});
