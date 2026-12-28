import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import type { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aClient } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { AddClientToActiveNatilleraCommand } from '../../natillera/app/command/add-client-to-active-natillera.command';
import { EnsureActiveNatilleraAcceptsClientQuery } from '../../natillera/app/query/ensure-active-natillera-accepts-client.query';
import { GetNatilleraClientIdsQuery } from '../../natillera/app/query/get-natillera-client-ids.query';
import { GetNatilleraYearsMissingHolderQuery } from '../../natillera/app/query/get-natillera-years-missing-holder.query';
import { GetLinkedUsersQuery } from '../../user/app/query/get-linked-users.query';
import { ClientErrorCodes } from '../domain/error/client-error.constant';
import type { ClientRepository } from '../domain/port/client.repository';
import { ClientApp } from './client.app';
import { clientDependencyLockKey } from './client-dependency.lock';

describe('ClientApp', () => {
    let repository: Mocked<ClientRepository>;
    let queries: FakeBus;
    let commands: FakeBus;
    let lock: Mocked<LockRepository>;
    let app: ClientApp;

    beforeEach(() => {
        repository = mockOf<ClientRepository>(
            'create',
            'update',
            'updateHolder',
            'getById',
            'search',
            'getDependents',
            'getByIds',
            'getExistingIds',
        );
        repository.getDependents.mockResolvedValue([]);
        queries = fakeBus()
            .on(EnsureActiveNatilleraAcceptsClientQuery, () => undefined)
            .on(GetNatilleraClientIdsQuery, () => ['client-1'])
            .on(GetLinkedUsersQuery, () => [])
            .on(GetNatilleraYearsMissingHolderQuery, () => []);
        commands = fakeBus().on(AddClientToActiveNatilleraCommand, () => undefined);
        lock = mockOf<LockRepository>('runExclusive');
        lock.runExclusive.mockImplementation((_key: string, work: () => Promise<unknown>) => work());
        app = new ClientApp(repository, queries as never, commands as never, lock);
    });

    /** Answers getById with the given clients, by identifier. */
    function stored(...clients: ReturnType<typeof aClient>[]): void {
        repository.getById.mockImplementation((id: { toString(): string }) =>
            Promise.resolve(clients.find((client) => client.id.toString() === id.toString()) ?? null),
        );
    }

    describe('register', () => {
        it('registers a client', async () => {
            const client = await app.register('Ana', '3001234567');

            expect(repository.create).toHaveBeenCalledWith(client);
            expect(queries.execute).not.toHaveBeenCalled();
            expect(commands.execute).not.toHaveBeenCalled();
        });

        it('registers a client into the active natillera, checking first that it fits', async () => {
            const client = await app.register('Ana', null, true);

            expect(queries.sent(EnsureActiveNatilleraAcceptsClientQuery)[0]).toMatchObject({
                clientId: client.id.toString(),
                holderId: null,
            });
            expect(commands.sent(AddClientToActiveNatilleraCommand)[0].clientId).toBe(client.id.toString());
            expect(lock.runExclusive).not.toHaveBeenCalled();
        });

        it('registers a dependent under the client-dependency lock', async () => {
            stored(aClient('holder-1', 'Marta Ruiz'));

            const client = await app.register('Juan Ruiz', null, false, ' holder-1 ');

            expect(client.holderId?.toString()).toBe('holder-1');
            expect(repository.create).toHaveBeenCalledWith(client);
            expect(lock.runExclusive).toHaveBeenCalledWith(clientDependencyLockKey(), expect.any(Function));
        });

        it('checks that the holder takes part in the active natillera before a dependent joins it', async () => {
            stored(aClient('holder-1'));

            const client = await app.register('Juan Ruiz', null, true, 'holder-1');

            expect(queries.sent(EnsureActiveNatilleraAcceptsClientQuery)[0]).toMatchObject({
                clientId: client.id.toString(),
                holderId: 'holder-1',
            });
        });

        it.each([null, '  '])('registers a client that depends on no one when the holder is %p', async (holderId) => {
            const client = await app.register('Ana', null, false, holderId);

            expect(client.isDependent).toBe(false);
            expect(lock.runExclusive).not.toHaveBeenCalled();
        });

        it('rejects a holder that does not exist', async () => {
            stored();

            const error = await exceptionOf(() => app.register('Juan', null, false, 'holder-9'));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.code).toBe(ClientErrorCodes.holderNotFound);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('rejects a holder that depends on another client', async () => {
            stored(aClient('holder-1', 'Juan', null, 'holder-0'));

            const error = await exceptionOf(() => app.register('Pedro', null, false, 'holder-1'));

            expect(error.code).toBe(ClientErrorCodes.holderIsDependent);
            expect(repository.create).not.toHaveBeenCalled();
        });

        it('rejects a holder that is not an identifier', async () => {
            expect((await exceptionOf(() => app.register('Pedro', null, false, 42))).getStatus()).toBe(
                HttpStatus.BAD_REQUEST,
            );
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
            expect(repository.updateHolder).not.toHaveBeenCalled();
            expect(lock.runExclusive).not.toHaveBeenCalled();
        });

        it('fails for a client that does not exist', async () => {
            repository.getById.mockResolvedValue(null);

            expect((await exceptionOf(() => app.update('client-9', 'Ana'))).getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect((await exceptionOf(() => app.update('client-9', 'Ana', null, null))).getStatus()).toBe(
                HttpStatus.NOT_FOUND,
            );
        });

        it('makes a client depend on a holder under the client-dependency lock, checking the other contexts', async () => {
            stored(aClient('client-1'), aClient('holder-1', 'Marta Ruiz'));

            const client = await app.update('client-1', 'Juan Ruiz', null, 'holder-1');

            expect(client.holderId?.toString()).toBe('holder-1');
            expect(repository.update).toHaveBeenCalledWith(client);
            expect(repository.updateHolder).toHaveBeenCalledWith(client);
            expect(lock.runExclusive).toHaveBeenCalledWith(clientDependencyLockKey(), expect.any(Function));
            expect(queries.sent(GetLinkedUsersQuery)[0].clientIds).toEqual(['client-1']);
            expect(queries.sent(GetNatilleraYearsMissingHolderQuery)[0]).toMatchObject({
                clientId: 'client-1',
                holderId: 'holder-1',
            });
        });

        it('keeps the holder a client already has without writing it again', async () => {
            stored(aClient('client-1', 'Juan', null, 'holder-1'));

            const client = await app.update('client-1', 'Juan Ruiz', null, 'holder-1');

            expect(repository.update).toHaveBeenCalledWith(client);
            expect(repository.updateHolder).not.toHaveBeenCalled();
            expect(queries.execute).not.toHaveBeenCalled();
        });

        it('makes a dependent depend on no one without further checks', async () => {
            stored(aClient('client-1', 'Juan', null, 'holder-1'));

            const client = await app.update('client-1', 'Juan', null, null);

            expect(client.isDependent).toBe(false);
            expect(repository.updateHolder).toHaveBeenCalledWith(client);
            expect(queries.execute).not.toHaveBeenCalled();
        });

        it('rejects the client itself as its holder', async () => {
            stored(aClient('client-1'));

            const error = await exceptionOf(() => app.update('client-1', 'Ana', null, 'client-1'));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.code).toBe(ClientErrorCodes.selfHolder);
        });

        it('rejects a holder that does not exist', async () => {
            stored(aClient('client-1'));

            expect((await exceptionOf(() => app.update('client-1', 'Ana', null, 'holder-9'))).code).toBe(
                ClientErrorCodes.holderNotFound,
            );
        });

        it('rejects a client with dependents', async () => {
            stored(aClient('client-1'), aClient('holder-1'));
            repository.getDependents.mockResolvedValue([aClient('client-2', 'Luis', null, 'client-1')]);

            const error = await exceptionOf(() => app.update('client-1', 'Ana', null, 'holder-1'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(ClientErrorCodes.hasDependents);
            expect(repository.updateHolder).not.toHaveBeenCalled();
        });

        it('rejects a client linked to a user', async () => {
            stored(aClient('client-1'), aClient('holder-1'));
            queries.on(GetLinkedUsersQuery, () => [
                { id: 'user-1', name: 'Ana', email: 'a@b.co', clientId: 'client-1' },
            ]);

            const error = await exceptionOf(() => app.update('client-1', 'Ana', null, 'holder-1'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(ClientErrorCodes.linkedToUser);
        });

        it('rejects a client that takes part in natilleras its holder does not', async () => {
            stored(aClient('client-1'), aClient('holder-1'));
            queries.on(GetNatilleraYearsMissingHolderQuery, () => [2026, 2025]);

            const error = await exceptionOf(() => app.update('client-1', 'Ana', null, 'holder-1'));

            expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
            expect(error.code).toBe(ClientErrorCodes.holderNotInNatilleras);
            expect(error.message).toContain('2026, 2025');
            expect(repository.update).not.toHaveBeenCalled();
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

        it('gives the dependents of a client', async () => {
            const dependents = [aClient('client-2', 'Luis', null, 'client-1')];
            repository.getDependents.mockResolvedValue(dependents);

            await expect(app.getDependents('client-1')).resolves.toBe(dependents);
            expect((repository.getDependents.mock.calls[0] as [IdValueObject])[0].toString()).toBe('client-1');
        });

        it('gives the holders of some clients, reading only those not among them', async () => {
            const holder = aClient('holder-1', 'Marta');
            const outside = aClient('holder-2', 'Rosa');
            const clients = [
                holder,
                aClient('client-1', 'Juan', null, 'holder-1'),
                aClient('client-2', 'Luz', null, 'holder-2'),
                aClient('client-3', 'Sol', null, 'holder-9'),
            ];
            repository.getByIds.mockResolvedValue([outside]);

            const holders = await app.getHolders(clients);

            expect(repository.getByIds).toHaveBeenCalledWith(['holder-2', 'holder-9']);
            expect([...holders]).toEqual([
                ['holder-1', holder],
                ['holder-2', outside],
            ]);
        });

        it('reads no holder when no client depends on another one', async () => {
            await expect(app.getHolders([aClient()])).resolves.toEqual(new Map());
            expect(repository.getByIds).not.toHaveBeenCalled();
        });

        it('gives the existing ids without asking the database for none', async () => {
            repository.getExistingIds.mockResolvedValue(['client-1']);

            await expect(app.getExistingIds([])).resolves.toEqual([]);
            await expect(app.getExistingIds(['client-1', 'client-9'])).resolves.toEqual(['client-1']);
            expect(repository.getExistingIds).toHaveBeenCalledTimes(1);
        });
    });
});
