import { HttpStatus } from '@nestjs/common';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { Exception } from '@shared/domain/error/exception';
import type { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aUser } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { clientDependencyLockKey } from '../../client/app/client-dependency.lock';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import { GetExistingClientIdsQuery } from '../../client/app/query/get-existing-client-ids.query';
import { EnsureRoleExistsQuery } from '../../role/app/query/ensure-role-exists.query';
import type { UserRepository } from '../domain/port/user.repository';
import { UserApp } from './user.app';
import { GetUserSummaryQueryHandler } from './query/get-user-summary.query-handler';
import { GetUserSummaryQuery } from './query/get-user-summary.query';
import { VerifyUserCredentialsQueryHandler } from './query/verify-user-credentials.query-handler';
import { VerifyUserCredentialsQuery } from './query/verify-user-credentials.query';
import { RegisterUserCommandHandler } from './command/register-user.command-handler';
import { RegisterUserCommand } from './command/register-user.command';
import { LinkUserToClientCommandHandler } from './command/link-user-to-client.command-handler';
import { LinkUserToClientCommand } from './command/link-user-to-client.command';
import { UnlinkUserFromClientCommandHandler } from './command/unlink-user-from-client.command-handler';
import { UnlinkUserFromClientCommand } from './command/unlink-user-from-client.command';
import { GetLinkedUsersQueryHandler } from './query/get-linked-users.query-handler';
import { GetLinkedUsersQuery } from './query/get-linked-users.query';
import { GetUnlinkedUsersQueryHandler } from './query/get-unlinked-users.query-handler';
import { GetUnlinkedUsersQuery } from './query/get-unlinked-users.query';

describe('UserApp', () => {
    let repository: Mocked<UserRepository>;
    let crypto: Mocked<CryptoRepository>;
    let bus: FakeBus;
    let lock: Mocked<LockRepository>;
    let app: UserApp;
    let holderOf: Record<string, string>;

    beforeEach(() => {
        repository = mockOf<UserRepository>(
            'create',
            'getById',
            'getByEmail',
            'getByClientId',
            'getByClientIds',
            'searchUnlinked',
            'linkClient',
            'unlinkClient',
        );
        repository.getByEmail.mockResolvedValue(null);
        crypto = mockOf<CryptoRepository>('hash', 'compare');
        crypto.hash.mockResolvedValue('hashed');
        bus = fakeBus()
            .on(EnsureRoleExistsQuery, (query) => {
                if (query.name === 'SUPERUSER') {
                    throw new Exception('unknown role', HttpStatus.BAD_REQUEST);
                }
            })
            .on(GetExistingClientIdsQuery, (query) => query.ids.filter((id) => id.startsWith('client-')))
            .on(GetClientsByIdsQuery, (query) =>
                query.ids
                    .filter((id) => id.startsWith('client-'))
                    .map((id) => ({
                        id,
                        name: id,
                        phone: null,
                        holder: holderOf[id] ? { id: holderOf[id], name: holderOf[id] } : null,
                    })),
            );
        holderOf = {};
        lock = mockOf<LockRepository>('runExclusive');
        lock.runExclusive.mockImplementation((_key: string, work: () => Promise<unknown>) => work());
        app = new UserApp(repository, crypto, bus as never, lock);
    });

    it('registers a user with the hash of its password, once the role context accepts its role', async () => {
        const user = await app.register('Ana', 'ana@natiamigos.test', 'Str0ng-pass', 'OWNER');

        expect(bus.sent(EnsureRoleExistsQuery)[0].name).toBe('OWNER');
        expect(crypto.hash).toHaveBeenCalledWith('Str0ng-pass');
        expect(user.password.toString()).toBe('hashed');
        expect(user.role.toString()).toBe('OWNER');
        expect(repository.create).toHaveBeenCalledWith(user);
    });

    it.each([
        ['a weak password', 'weak', 'OWNER'],
        ['an unknown role', 'Str0ng-pass', 'SUPERUSER'],
    ])('rejects %s before hashing', async (_case, password, role) => {
        const error = await exceptionOf(() => app.register('Ana', 'ana@natiamigos.test', password, role));

        expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(crypto.hash).not.toHaveBeenCalled();
    });

    it('rejects an email already in use', async () => {
        repository.getByEmail.mockResolvedValue(aUser());

        expect(
            (await exceptionOf(() => app.register('Ana', 'ana@natiamigos.test', 'Str0ng-pass', 'OWNER'))).getStatus(),
        ).toBe(HttpStatus.CONFLICT);
        expect(repository.create).not.toHaveBeenCalled();
    });

    it('gives the summary of a user, without its password, or null', async () => {
        repository.getById.mockResolvedValueOnce(aUser({ clientId: 'client-1', role: 'CLIENT' }));

        await expect(app.getSummary('user-1')).resolves.toEqual({
            id: 'user-1',
            email: 'ana@natiamigos.test',
            active: true,
            role: 'CLIENT',
            clientId: 'client-1',
        });
        repository.getById.mockResolvedValueOnce(null);
        await expect(app.getSummary('user-9')).resolves.toBeNull();
    });

    describe('verifyCredentials', () => {
        it('gives the summary of the user whose password matches, active or not', async () => {
            repository.getByEmail.mockResolvedValue(aUser({ status: 'INACTIVE' }));
            crypto.compare.mockResolvedValue(true);

            await expect(app.verifyCredentials('ana@natiamigos.test', 'pass')).resolves.toEqual(
                expect.objectContaining({ id: 'user-1', active: false, clientId: null }),
            );
            expect(crypto.compare).toHaveBeenCalledWith('pass', 'hashed-password');
        });

        it('gives null for a wrong password or an unknown email', async () => {
            repository.getByEmail.mockResolvedValueOnce(aUser());
            crypto.compare.mockResolvedValue(false);

            await expect(app.verifyCredentials('ana@natiamigos.test', 'wrong')).resolves.toBeNull();
            await expect(app.verifyCredentials('nobody@natiamigos.test', 'pass')).resolves.toBeNull();
            expect(crypto.compare).toHaveBeenCalledTimes(1);
        });
    });

    it('gives the users linked to some clients, and asks nothing for no clients', async () => {
        repository.getByClientIds.mockResolvedValue([aUser({ clientId: 'client-1' }), aUser({ id: 'user-2' })]);

        await expect(app.getLinkedUsers(['client-1', 'client-2'])).resolves.toEqual([
            { id: 'user-1', name: 'Ana Pérez', email: 'ana@natiamigos.test', clientId: 'client-1' },
        ]);
        expect(repository.getByClientIds).toHaveBeenCalledWith(['client-1', 'client-2']);

        await expect(app.getLinkedUsers([])).resolves.toEqual([]);
        expect(repository.getByClientIds).toHaveBeenCalledTimes(1);
    });

    describe('searchUnlinked', () => {
        it('looks for the first unlinked users with the trimmed text, or every one when blank', async () => {
            repository.searchUnlinked.mockResolvedValue([aUser()]);

            await expect(app.searchUnlinked('  ana ')).resolves.toEqual([aUser()]);
            await app.searchUnlinked('   ');
            await app.searchUnlinked();

            expect(repository.searchUnlinked.mock.calls).toEqual([
                ['ana', 10],
                [null, 10],
                [null, 10],
            ]);
        });

        it('rejects a search text that is too long', async () => {
            expect((await exceptionOf(() => app.searchUnlinked('a'.repeat(101)))).getStatus()).toBe(
                HttpStatus.BAD_REQUEST,
            );
            expect(repository.searchUnlinked).not.toHaveBeenCalled();
        });
    });

    describe('linkToClient', () => {
        beforeEach(() => {
            repository.getById.mockResolvedValue(aUser());
            repository.getByClientId.mockResolvedValue(null);
            repository.linkClient.mockResolvedValue(true);
        });

        it('links an unlinked user to a client without user', async () => {
            const user = await app.linkToClient('client-1', 'user-1', 'admin-1');

            expect(bus.sent(GetClientsByIdsQuery)[0].ids).toEqual(['client-1']);
            expect(user.clientId?.toString()).toBe('client-1');
            expect(repository.linkClient).toHaveBeenCalledWith(user);
            expect(lock.runExclusive).toHaveBeenCalledWith(clientDependencyLockKey(), expect.any(Function));
        });

        it('rejects a client that depends on another one', async () => {
            holderOf = { 'client-1': 'client-0' };

            const error = await exceptionOf(() => app.linkToClient('client-1', 'user-1', 'admin-1'));

            expect([error.getStatus(), error.code]).toEqual([HttpStatus.CONFLICT, 'CLIENT_IS_DEPENDENT']);
            expect(repository.linkClient).not.toHaveBeenCalled();
        });

        it('changes nothing when they are already linked', async () => {
            repository.getById.mockResolvedValue(aUser({ clientId: 'client-1' }));

            expect((await app.linkToClient('client-1', 'user-1', 'admin-1')).clientId?.toString()).toBe('client-1');
            expect(repository.linkClient).not.toHaveBeenCalled();
        });

        it.each([
            ['client', 'missing-1', 'user-1'],
            ['user', 'client-1', 'user-9'],
        ])('rejects an unknown %s', async (_case, clientId, userId) => {
            repository.getById.mockImplementation((id: IdValueObject) =>
                Promise.resolve(id.toString() === 'user-1' ? aUser() : null),
            );

            expect((await exceptionOf(() => app.linkToClient(clientId, userId, 'admin-1'))).getStatus()).toBe(
                HttpStatus.NOT_FOUND,
            );
            expect(repository.linkClient).not.toHaveBeenCalled();
        });

        it('rejects a user linked to another client', async () => {
            repository.getById.mockResolvedValue(aUser({ clientId: 'client-2' }));

            const error = await exceptionOf(() => app.linkToClient('client-1', 'user-1', 'admin-1'));

            expect([error.getStatus(), error.code]).toEqual([HttpStatus.CONFLICT, 'USER_ALREADY_LINKED']);
            expect(repository.linkClient).not.toHaveBeenCalled();
        });

        it('rejects a client linked to another user', async () => {
            repository.getByClientId.mockResolvedValue(aUser({ id: 'user-2', clientId: 'client-1' }));

            const error = await exceptionOf(() => app.linkToClient('client-1', 'user-1', 'admin-1'));

            expect([error.getStatus(), error.code]).toEqual([HttpStatus.CONFLICT, 'CLIENT_ALREADY_LINKED']);
            expect(repository.linkClient).not.toHaveBeenCalled();
        });

        it.each<[string, ReturnType<typeof aUser> | null, string]>([
            ['the user was linked to another client', aUser({ clientId: 'client-2' }), 'USER_ALREADY_LINKED'],
            ['the client was linked to another user', aUser(), 'CLIENT_ALREADY_LINKED'],
            ['the user was deleted', null, 'CLIENT_ALREADY_LINKED'],
        ])('tells why the link was not saved when, meanwhile, %s', async (_case, current, code) => {
            repository.getById.mockResolvedValueOnce(aUser()).mockResolvedValueOnce(current);
            repository.linkClient.mockResolvedValue(false);

            const error = await exceptionOf(() => app.linkToClient('client-1', 'user-1', 'admin-1'));

            expect([error.getStatus(), error.code]).toEqual([HttpStatus.CONFLICT, code]);
        });
    });

    describe('unlinkFromClient', () => {
        it.each([true, false])('unlinks a client from its user (it had one: %s)', async (hadUser) => {
            repository.unlinkClient.mockResolvedValue(hadUser);

            await app.unlinkFromClient('client-1', 'admin-1');

            expect((repository.unlinkClient.mock.calls[0] as [IdValueObject])[0].toString()).toBe('client-1');
        });

        it('rejects an unknown client', async () => {
            expect((await exceptionOf(() => app.unlinkFromClient('missing-1', 'admin-1'))).getStatus()).toBe(
                HttpStatus.NOT_FOUND,
            );
            expect(repository.unlinkClient).not.toHaveBeenCalled();
        });
    });

    it('has handlers that delegate to it', async () => {
        const userApp = mockOf<UserApp>(
            'register',
            'getSummary',
            'verifyCredentials',
            'linkToClient',
            'unlinkFromClient',
            'getLinkedUsers',
            'searchUnlinked',
        );
        userApp.linkToClient.mockResolvedValue('linked');
        userApp.getLinkedUsers.mockResolvedValue('linked users');
        userApp.searchUnlinked.mockResolvedValue('unlinked users');
        userApp.register.mockResolvedValue('registered');
        userApp.getSummary.mockResolvedValue('summary');
        userApp.verifyCredentials.mockResolvedValue('verified');
        const asApp = userApp as unknown as UserApp;

        await expect(
            new RegisterUserCommandHandler(asApp).execute(new RegisterUserCommand('Ana', 'a@b.co', 'p', 'OWNER')),
        ).resolves.toBe('registered');
        await expect(new GetUserSummaryQueryHandler(asApp).execute(new GetUserSummaryQuery('user-1'))).resolves.toBe(
            'summary',
        );
        await expect(
            new VerifyUserCredentialsQueryHandler(asApp).execute(new VerifyUserCredentialsQuery('a@b.co', 'p')),
        ).resolves.toBe('verified');
        expect(userApp.register).toHaveBeenCalledWith('Ana', 'a@b.co', 'p', 'OWNER');
        expect(userApp.verifyCredentials).toHaveBeenCalledWith('a@b.co', 'p');

        await expect(
            new LinkUserToClientCommandHandler(asApp).execute(new LinkUserToClientCommand('client-1', 'user-1', 'a-1')),
        ).resolves.toBe('linked');
        await new UnlinkUserFromClientCommandHandler(asApp).execute(new UnlinkUserFromClientCommand('client-1', 'a-1'));
        await expect(
            new GetLinkedUsersQueryHandler(asApp).execute(new GetLinkedUsersQuery(['client-1'])),
        ).resolves.toBe('linked users');
        await expect(new GetUnlinkedUsersQueryHandler(asApp).execute(new GetUnlinkedUsersQuery('ana'))).resolves.toBe(
            'unlinked users',
        );
        expect(userApp.linkToClient).toHaveBeenCalledWith('client-1', 'user-1', 'a-1');
        expect(userApp.unlinkFromClient).toHaveBeenCalledWith('client-1', 'a-1');
        expect(userApp.getLinkedUsers).toHaveBeenCalledWith(['client-1']);
        expect(userApp.searchUnlinked).toHaveBeenCalledWith('ana');
    });
});
