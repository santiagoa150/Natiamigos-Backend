import { HttpStatus } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { aRole } from '@test/support/builders';
import { exceptionOf, mockOf, syncExceptionOf } from '@test/support/unit';
import { RoleApp } from './app/role.app';
import { EnsureRoleExistsQueryHandler } from './app/query/ensure-role-exists.query-handler';
import { EnsureRoleExistsQuery } from './app/query/ensure-role-exists.query';
import { GetRoleModulesQueryHandler } from './app/query/get-role-modules.query-handler';
import { GetRoleModulesQuery } from './app/query/get-role-modules.query';
import type { RoleRepository } from './domain/port/role.repository';
import { Role } from './domain/role';
import { RoleNameValueObject } from './domain/value-object/role-name.value-object';
import { RoleRecordMapper } from './infra/adapter/postgres/role-record.mapper';
import type { RoleRecord } from './infra/adapter/postgres/role.entity';
import { PostgresRoleRepository } from './infra/adapter/postgres/role.repository';

describe('Role', () => {
    it('grants its modules, or every module when it has all of them', () => {
        expect(aRole().grants('CLIENTS')).toBe(true);
        expect(aRole().grants('SAVINGS')).toBe(false);
        expect(aRole('ADMIN', [], null, true).grants('SAVINGS')).toBe(true);
    });

    it('orders modules by its own order, then the rest by name', () => {
        const role = aRole('OWNER', ['NATILLERA', 'CLIENTS']);

        expect(['SAVINGS', 'CLIENTS', 'ALPHA', 'NATILLERA'].sort((a, b) => role.compareModules(a, b))).toEqual([
            'NATILLERA',
            'CLIENTS',
            'ALPHA',
            'SAVINGS',
        ]);
    });

    it('picks its default module when available, else the first one', () => {
        expect(aRole().defaultModuleAmong(['CLIENTS', 'NATILLERA'])).toBe('NATILLERA');
        expect(aRole().defaultModuleAmong(['CLIENTS'])).toBe('CLIENTS');
        expect(aRole('OWNER', [], null).defaultModuleAmong(['CLIENTS'])).toBe('CLIENTS');
        expect(aRole().defaultModuleAmong([])).toBeNull();
    });

    it('registers a new role', () => {
        const role = Role.register('CLIENT', false, ['SAVINGS'], null);

        expect(role.id.toString()).toEqual(expect.any(String));
        expect(role.name.toString()).toBe('CLIENT');
        expect(role.allModules.toBoolean()).toBe(false);
        expect(role.modules.toArray()).toEqual(['SAVINGS']);
        expect(role.defaultModule).toBeNull();
        expect(Role.register('OWNER', false, [], 'NATILLERA').defaultModule?.toString()).toBe('NATILLERA');
    });

    it('only knows the roles of the application', () => {
        expect(syncExceptionOf(() => RoleNameValueObject.create('ROOT')).getStatus()).toBe(HttpStatus.BAD_REQUEST);
    });
});

describe('RoleApp', () => {
    const repository = mockOf<RoleRepository>('getByName');
    const app = new RoleApp(repository);

    beforeEach(() => {
        repository.getByName.mockResolvedValue(aRole('OWNER', ['NATILLERA', 'CLIENTS'], 'CLIENTS'));
    });

    it('picks the modules its role grants among the given ones, in its order, and the default one', async () => {
        const query = new GetRoleModulesQuery('OWNER', ['SAVINGS', 'CLIENTS', 'NATILLERA']);

        await expect(new GetRoleModulesQueryHandler(app).execute(query)).resolves.toEqual({
            modules: ['NATILLERA', 'CLIENTS'],
            defaultModule: 'CLIENTS',
        });
        expect(repository.getByName).toHaveBeenCalledWith(RoleNameValueObject.create('OWNER'));
    });

    it('gives no modules for a role that is not stored', async () => {
        repository.getByName.mockResolvedValue(null);

        await expect(app.modulesOf('CLIENT', ['SAVINGS'])).resolves.toBeNull();
    });

    it('checks that a role exists, through its query handler', async () => {
        const handler = new EnsureRoleExistsQueryHandler(app);

        await expect(handler.execute(new EnsureRoleExistsQuery('CLIENT'))).resolves.toBeUndefined();
        expect((await exceptionOf(() => handler.execute(new EnsureRoleExistsQuery('ROOT')))).getStatus()).toBe(
            HttpStatus.BAD_REQUEST,
        );
    });
});

describe('PostgresRoleRepository', () => {
    const typeorm = { findOne: jest.fn() };
    const repository = new PostgresRoleRepository(typeorm as unknown as Repository<RoleRecord>);

    it('reads a role with its modules in their order', async () => {
        const record = Object.assign(new RoleRecordMapper().normalize(aRole()), {
            modules: [
                { moduleName: 'CLIENTS', position: 2 },
                { moduleName: 'NATILLERA', position: 1 },
            ],
        });
        typeorm.findOne.mockResolvedValue(record);

        const role = await repository.getByName(RoleNameValueObject.create('OWNER'));

        expect(role?.modules.toArray()).toEqual(['NATILLERA', 'CLIENTS']);
        expect(role?.defaultModule?.toString()).toBe('NATILLERA');
    });

    it('reads a role without modules or default module', async () => {
        typeorm.findOne.mockResolvedValue(
            Object.assign(new RoleRecordMapper().normalize(aRole('ADMIN', [], null, true)), { modules: undefined }),
        );

        const role = await repository.getByName(RoleNameValueObject.create('ADMIN'));

        expect(role?.modules.toArray()).toEqual([]);
        expect(role?.defaultModule).toBeNull();
    });

    it('gives null for a role that does not exist', async () => {
        typeorm.findOne.mockResolvedValue(null);

        expect(await repository.getByName(RoleNameValueObject.create('CLIENT'))).toBeNull();
    });

    it('turns a database failure into a 500', async () => {
        typeorm.findOne.mockRejectedValue(new Error('down'));

        expect((await exceptionOf(() => repository.getByName(RoleNameValueObject.create('CLIENT')))).getStatus()).toBe(
            HttpStatus.INTERNAL_SERVER_ERROR,
        );
    });
});
