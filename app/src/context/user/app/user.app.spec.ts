import { HttpStatus } from '@nestjs/common';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { Exception } from '@shared/domain/error/exception';
import { aUser } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { EnsureRoleExistsQuery } from '../../role/app/query/ensure-role-exists.query';
import type { UserRepository } from '../domain/port/user.repository';
import { UserApp } from './user.app';
import { GetUserSummaryQueryHandler } from './query/get-user-summary.query-handler';
import { GetUserSummaryQuery } from './query/get-user-summary.query';
import { VerifyUserCredentialsQueryHandler } from './query/verify-user-credentials.query-handler';
import { VerifyUserCredentialsQuery } from './query/verify-user-credentials.query';
import { RegisterUserCommandHandler } from './command/register-user.command-handler';
import { RegisterUserCommand } from './command/register-user.command';

describe('UserApp', () => {
    let repository: Mocked<UserRepository>;
    let crypto: Mocked<CryptoRepository>;
    let bus: FakeBus;
    let app: UserApp;

    beforeEach(() => {
        repository = mockOf<UserRepository>('create', 'getById', 'getByEmail');
        repository.getByEmail.mockResolvedValue(null);
        crypto = mockOf<CryptoRepository>('hash', 'compare');
        crypto.hash.mockResolvedValue('hashed');
        bus = fakeBus().on(EnsureRoleExistsQuery, (query) => {
            if (query.name === 'SUPERUSER') {
                throw new Exception('unknown role', HttpStatus.BAD_REQUEST);
            }
        });
        app = new UserApp(repository, crypto, bus as never);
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

    it('has handlers that delegate to it', async () => {
        const userApp = mockOf<UserApp>('register', 'getSummary', 'verifyCredentials');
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
    });
});
