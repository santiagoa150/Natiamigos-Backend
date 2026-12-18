import { HttpStatus } from '@nestjs/common';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { aUser } from '@test/support/builders';
import { exceptionOf, mockOf } from '@test/support/unit';
import type { Mocked } from '@test/support/unit';
import type { UserRepository } from '../domain/port/user.repository';
import { UserApp } from './user.app';
import { GetUserByEmailQueryHandler } from './query/get-user-by-email.query-handler';
import { GetUserByEmailQuery } from './query/get-user-by-email.query';
import { GetUserByIdQueryHandler } from './query/get-user-by-id.query-handler';
import { GetUserByIdQuery } from './query/get-user-by-id.query';
import { RegisterUserCommandHandler } from './command/register-user.command-handler';
import { RegisterUserCommand } from './command/register-user.command';

describe('UserApp', () => {
    let repository: Mocked<UserRepository>;
    let crypto: Mocked<CryptoRepository>;
    let app: UserApp;

    beforeEach(() => {
        repository = mockOf<UserRepository>('create', 'getById', 'getByEmail');
        repository.getByEmail.mockResolvedValue(null);
        crypto = mockOf<CryptoRepository>('hash', 'compare');
        crypto.hash.mockResolvedValue('hashed');
        app = new UserApp(repository, crypto);
    });

    it('registers a user with the hash of its password', async () => {
        const user = await app.register('Ana', 'ana@natiamigos.test', 'Str0ng-pass', 'OWNER');

        expect(crypto.hash).toHaveBeenCalledWith('Str0ng-pass');
        expect(user.password.toString()).toBe('hashed');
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

    it('reads users by email and by id', async () => {
        const user = aUser();
        repository.getByEmail.mockResolvedValue(user);
        repository.getById.mockResolvedValue(user);

        await expect(app.getByEmail('ana@natiamigos.test')).resolves.toBe(user);
        await expect(app.getById('user-1')).resolves.toBe(user);
    });

    it('has handlers that delegate to it', async () => {
        const userApp = mockOf<UserApp>('register', 'getByEmail', 'getById');
        userApp.register.mockResolvedValue('registered');
        userApp.getByEmail.mockResolvedValue('by-email');
        userApp.getById.mockResolvedValue('by-id');
        const asApp = userApp as unknown as UserApp;

        await expect(
            new RegisterUserCommandHandler(asApp).execute(new RegisterUserCommand('Ana', 'a@b.co', 'p', 'OWNER')),
        ).resolves.toBe('registered');
        await expect(new GetUserByEmailQueryHandler(asApp).execute(new GetUserByEmailQuery('a@b.co'))).resolves.toBe(
            'by-email',
        );
        await expect(new GetUserByIdQueryHandler(asApp).execute(new GetUserByIdQuery('user-1'))).resolves.toBe('by-id');
        expect(userApp.register).toHaveBeenCalledWith('Ana', 'a@b.co', 'p', 'OWNER');
    });
});
