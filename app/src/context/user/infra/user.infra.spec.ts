import type { CommandBus } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aUser } from '@test/support/builders';
import { exceptionOf, fakeBus } from '@test/support/unit';
import { RegisterUserCommand } from '../app/command/register-user.command';
import { EmailValueObject } from '../domain/value-object/email.value-object';
import { UserRecordMapper } from './adapter/postgres/user-record.mapper';
import type { UserRecord } from './adapter/postgres/user.entity';
import { PostgresUserRepository } from './adapter/postgres/user.repository';
import { UserController } from './entry-point/http/user.controller';

describe('PostgresUserRepository', () => {
    const typeorm = { insert: jest.fn(), findOneBy: jest.fn() };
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

    it.each<[string, () => Promise<unknown>]>([
        ['create', () => repository.create(aUser())],
        ['getById', () => repository.getById(new IdValueObject('user-1'))],
        ['getByEmail', () => repository.getByEmail(email)],
    ])('%s turns a database failure into a 500', async (_method, run) => {
        typeorm.insert.mockRejectedValueOnce(new Error('down'));
        typeorm.findOneBy.mockRejectedValueOnce(new Error('down'));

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
