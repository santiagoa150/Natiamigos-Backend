import type { CommandBus } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import type { Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aUser } from '@test/support/builders';
import { exceptionOf, fakeBus } from '@test/support/unit';
import type { AuthenticatedRequest } from '../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { LinkUserToClientCommand } from '../app/command/link-user-to-client.command';
import { RegisterUserCommand } from '../app/command/register-user.command';
import { UnlinkUserFromClientCommand } from '../app/command/unlink-user-from-client.command';
import { GetUnlinkedUsersQuery } from '../app/query/get-unlinked-users.query';
import { EmailValueObject } from '../domain/value-object/email.value-object';
import { UserRecordMapper } from './adapter/postgres/user-record.mapper';
import type { UserRecord } from './adapter/postgres/user.entity';
import { PostgresUserRepository } from './adapter/postgres/user.repository';
import { ClientUserController } from './entry-point/http/client-user.controller';
import { UserController } from './entry-point/http/user.controller';

describe('PostgresUserRepository', () => {
    const builder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn(),
    };
    const typeorm = {
        insert: jest.fn(),
        findOneBy: jest.fn(),
        findBy: jest.fn(),
        update: jest.fn(),
        createQueryBuilder: jest.fn(() => builder),
    };
    const repository = new PostgresUserRepository(typeorm as unknown as Repository<UserRecord>);
    const email = EmailValueObject.create('ana@natiamigos.test');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('creates a user', async () => {
        await repository.create(aUser({ clientId: 'client-1' }));

        expect(typeorm.insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-1', clientId: 'client-1' }));
    });

    it('reads users by id and by email, or null', async () => {
        const record = new UserRecordMapper().normalize(aUser());
        typeorm.findOneBy.mockResolvedValueOnce(record).mockResolvedValueOnce(record).mockResolvedValue(null);

        expect((await repository.getById(new IdValueObject('user-1')))?.clientId).toBeNull();
        expect((await repository.getByEmail(email))?.id.toString()).toBe('user-1');
        expect(await repository.getById(new IdValueObject('user-9'))).toBeNull();
        expect(await repository.getByEmail(email)).toBeNull();
    });

    it('reads a user whose record has no client column value', async () => {
        typeorm.findOneBy.mockResolvedValue({ ...new UserRecordMapper().normalize(aUser()), clientId: undefined });

        expect((await repository.getById(new IdValueObject('user-1')))?.clientId).toBeNull();
    });

    it('reads the users linked to clients', async () => {
        const record = new UserRecordMapper().normalize(aUser({ clientId: 'client-1' }));
        typeorm.findOneBy.mockResolvedValueOnce(record).mockResolvedValueOnce(null);
        typeorm.findBy.mockResolvedValue([record]);

        expect((await repository.getByClientId(new IdValueObject('client-1')))?.id.toString()).toBe('user-1');
        expect(await repository.getByClientId(new IdValueObject('client-2'))).toBeNull();
        expect((await repository.getByClientIds(['client-1', 'client-2'])).map(({ id }) => id.toString())).toEqual([
            'user-1',
        ]);
        expect(typeorm.findOneBy).toHaveBeenCalledWith({ clientId: 'client-1' });
    });

    it('looks for the unlinked users by name or email, escaping the wildcards', async () => {
        builder.getMany.mockResolvedValue([new UserRecordMapper().normalize(aUser())]);

        expect((await repository.searchUnlinked('50%', 10)).map(({ id }) => id.toString())).toEqual(['user-1']);
        expect(builder.where).toHaveBeenCalledWith('account.client_id IS NULL');
        expect(builder.andWhere).toHaveBeenCalledWith(expect.stringContaining('ILIKE'), { text: '%50\\%%' });
        expect(builder.take).toHaveBeenCalledWith(10);

        builder.andWhere.mockClear();
        await repository.searchUnlinked(null, 10);
        expect(builder.andWhere).not.toHaveBeenCalled();
    });

    it('links a client only to a user that has none', async () => {
        typeorm.update
            .mockResolvedValueOnce({ affected: 1 })
            .mockResolvedValueOnce({ affected: 0 })
            .mockResolvedValue({});

        expect(await repository.linkClient(aUser({ clientId: 'client-1' }))).toBe(true);
        expect(await repository.linkClient(aUser({ clientId: 'client-1' }))).toBe(false);
        expect(await repository.linkClient(aUser())).toBe(false);
        expect(typeorm.update).toHaveBeenNthCalledWith(
            1,
            { id: 'user-1', clientId: expect.anything() as unknown },
            { clientId: 'client-1' },
        );
        expect(typeorm.update).toHaveBeenLastCalledWith(expect.anything(), { clientId: null });
    });

    it('does not link a client that another user took meanwhile', async () => {
        typeorm.update.mockRejectedValue(
            new QueryFailedError('UPDATE', [], Object.assign(new Error(), { code: '23505' })),
        );

        expect(await repository.linkClient(aUser({ clientId: 'client-1' }))).toBe(false);
    });

    it('unlinks a client, telling whether it had a user', async () => {
        typeorm.update
            .mockResolvedValueOnce({ affected: 1 })
            .mockResolvedValueOnce({ affected: 0 })
            .mockResolvedValueOnce({});

        expect(await repository.unlinkClient(new IdValueObject('client-1'))).toBe(true);
        expect(await repository.unlinkClient(new IdValueObject('client-1'))).toBe(false);
        expect(await repository.unlinkClient(new IdValueObject('client-1'))).toBe(false);
        expect(typeorm.update).toHaveBeenCalledWith({ clientId: 'client-1' }, { clientId: null });
    });

    it.each<[string, () => Promise<unknown>]>([
        ['create', () => repository.create(aUser())],
        ['getById', () => repository.getById(new IdValueObject('user-1'))],
        ['getByEmail', () => repository.getByEmail(email)],
        ['getByClientId', () => repository.getByClientId(new IdValueObject('client-1'))],
        ['getByClientIds', () => repository.getByClientIds(['client-1'])],
        ['searchUnlinked', () => repository.searchUnlinked(null, 10)],
        ['linkClient', () => repository.linkClient(aUser({ clientId: 'client-1' }))],
        ['unlinkClient', () => repository.unlinkClient(new IdValueObject('client-1'))],
    ])('%s turns a database failure into a 500', async (_method, run) => {
        typeorm.insert.mockRejectedValueOnce(new Error('down'));
        typeorm.findOneBy.mockRejectedValueOnce(new Error('down'));
        typeorm.findBy.mockRejectedValueOnce(new Error('down'));
        typeorm.update.mockRejectedValueOnce(new Error('down'));
        builder.getMany.mockRejectedValueOnce(new Error('down'));

        expect((await exceptionOf(run)).getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
});

describe('UserController', () => {
    it('registers a user', async () => {
        const commands = fakeBus<CommandBus>().on(RegisterUserCommand, () => aUser());
        const controller = new UserController(commands);

        await expect(
            controller.register({ name: 'Ana', email: 'ana@natiamigos.test', password: 'Str0ng-pass', role: 'OWNER' }),
        ).resolves.toEqual({ success: true });
        expect(commands.sent(RegisterUserCommand)[0]).toEqual(
            new RegisterUserCommand('Ana', 'ana@natiamigos.test', 'Str0ng-pass', 'OWNER'),
        );
    });
});

describe('ClientUserController', () => {
    const request = { user: { sub: 'admin-1', email: 'admin@natiamigos.test' } } as AuthenticatedRequest;
    const response = { id: 'user-1', name: 'Ana Pérez', email: 'ana@natiamigos.test' };
    const commands = fakeBus<CommandBus>()
        .on(LinkUserToClientCommand, () => aUser({ clientId: 'client-1' }))
        .on(UnlinkUserFromClientCommand, () => undefined);
    const queries = fakeBus().on(GetUnlinkedUsersQuery, () => [aUser()]);
    const controller = new ClientUserController(commands, queries);

    it('looks for the unlinked users, without their credentials', async () => {
        expect(await controller.searchUnlinked({ search: 'ana' })).toEqual([response]);
        expect(queries.sent(GetUnlinkedUsersQuery)[0]).toEqual(new GetUnlinkedUsersQuery('ana'));
    });

    it('links a user to a client on behalf of the authenticated user', async () => {
        expect(await controller.link('client-1', { userId: 'user-1' }, request)).toEqual(response);
        expect(commands.sent(LinkUserToClientCommand)[0]).toEqual(
            new LinkUserToClientCommand('client-1', 'user-1', 'admin-1'),
        );
    });

    it('unlinks a client on behalf of the authenticated user', async () => {
        await expect(controller.unlink('client-1', request)).resolves.toBeUndefined();
        expect(commands.sent(UnlinkUserFromClientCommand)[0]).toEqual(
            new UnlinkUserFromClientCommand('client-1', 'admin-1'),
        );
    });
});
