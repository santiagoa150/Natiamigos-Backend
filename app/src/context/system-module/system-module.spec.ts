import { HttpStatus, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Repository } from 'typeorm';
import { aModule, aUserSummary } from '@test/support/builders';
import { exceptionOf, fakeBus, httpContext, mockOf, syncExceptionOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { GetRoleModulesQuery } from '../role/app/query/get-role-modules.query';
import { GetUserSummaryQuery } from '../user/app/query/get-user-summary.query';
import { GetUserSystemModulesQueryHandler } from './app/query/get-user-system-modules.query-handler';
import { GetUserSystemModulesQuery } from './app/query/get-user-system-modules.query';
import { UserHasSystemModuleQueryHandler } from './app/query/user-has-system-module.query-handler';
import { UserHasSystemModuleQuery } from './app/query/user-has-system-module.query';
import { SystemModuleApp } from './app/system-module.app';
import type { SystemModuleRepository } from './domain/port/system-module.repository';
import { SystemModule } from './domain/system-module';
import { SystemModuleIconValueObject } from './domain/value-object/system-module-icon.value-object';
import { SystemModuleNameValueObject } from './domain/value-object/system-module-name.value-object';
import { RequireSystemModule, SystemModuleAccessGuard } from './infra/adapter/nestjs/system-module-access.guard';
import { SystemModuleRecordMapper } from './infra/adapter/postgres/system-module-record.mapper';
import type { SystemModuleRecord } from './infra/adapter/postgres/system-module.entity';
import { PostgresSystemModuleRepository } from './infra/adapter/postgres/system-module.repository';
import { SystemModuleController } from './infra/entry-point/http/system-module.controller';

const ALL = ['CONSOLIDATED', 'SAVINGS', 'CLIENTS', 'NATILLERA'].map((name) => aModule(name));

describe('SystemModule', () => {
    it('registers a module', () => {
        const module = SystemModule.register('NATILLERA', 'piggy-bank', true);

        expect(module.id.toString()).toEqual(expect.any(String));
        expect(module.name.toString()).toBe('NATILLERA');
        expect(module.icon.toString()).toBe('piggy-bank');
        expect(module.enabled.toBoolean()).toBe(true);
    });

    it.each(['natillera', 'NATILLERA_', 'A B'])('rejects the name %p', (name) => {
        expect(syncExceptionOf(() => SystemModuleNameValueObject.create(name)).getStatus()).toBe(
            HttpStatus.BAD_REQUEST,
        );
    });

    it.each(['Piggy', 'piggy--bank', '-piggy'])('rejects the icon %p', (icon) => {
        expect(syncExceptionOf(() => SystemModuleIconValueObject.create(icon)).getStatus()).toBe(
            HttpStatus.BAD_REQUEST,
        );
    });
});

describe('SystemModuleApp', () => {
    let repository: Mocked<SystemModuleRepository>;
    let bus: FakeBus;
    let app: SystemModuleApp;

    beforeEach(() => {
        repository = mockOf<SystemModuleRepository>('getEnabled');
        repository.getEnabled.mockResolvedValue(ALL);
        bus = fakeBus()
            .on(GetUserSummaryQuery, () => aUserSummary({ role: 'OWNER' }))
            .on(GetRoleModulesQuery, () => ({ modules: ['NATILLERA', 'CLIENTS', 'GONE'], defaultModule: 'CLIENTS' }));
        app = new SystemModuleApp(repository, bus as never);
    });

    it("gives the enabled modules the user's role grants, in the role's order, and the default one", async () => {
        const { modules, defaultModule } = await app.getForUser('user-1');

        expect(modules.map((module) => module.name.toString())).toEqual(['NATILLERA', 'CLIENTS']);
        expect(defaultModule).toBe('CLIENTS');
        expect(bus.sent(GetRoleModulesQuery)[0]).toEqual(
            new GetRoleModulesQuery('OWNER', ['CONSOLIDATED', 'SAVINGS', 'CLIENTS', 'NATILLERA']),
        );
    });

    it('rejects a user that no longer exists', async () => {
        bus.on(GetUserSummaryQuery, () => null);

        expect((await exceptionOf(() => app.getForUser('user-9'))).getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    });

    it('grants no module when the role does not exist', async () => {
        jest.spyOn(Logger.prototype, 'warn').mockImplementation();
        bus.on(GetRoleModulesQuery, () => null);

        await expect(app.getForUser('user-1')).resolves.toEqual({ modules: [], defaultModule: null });
        expect(Logger.prototype.warn).toHaveBeenCalled();
    });

    it('tells whether the user can use any of the modules', async () => {
        await expect(app.userHasAny('user-1', ['SAVINGS', 'CLIENTS'])).resolves.toBe(true);
        await expect(app.userHasAny('user-1', ['SAVINGS'])).resolves.toBe(false);
    });

    it('has query handlers that delegate to it', async () => {
        const systemModuleApp = mockOf<SystemModuleApp>('getForUser', 'userHasAny');
        systemModuleApp.getForUser.mockResolvedValue('modules');
        systemModuleApp.userHasAny.mockResolvedValue(true);
        const asApp = systemModuleApp as unknown as SystemModuleApp;

        await expect(
            new GetUserSystemModulesQueryHandler(asApp).execute(new GetUserSystemModulesQuery('user-1')),
        ).resolves.toBe('modules');
        await expect(
            new UserHasSystemModuleQueryHandler(asApp).execute(new UserHasSystemModuleQuery('user-1', ['CLIENTS'])),
        ).resolves.toBe(true);
        expect(systemModuleApp.userHasAny).toHaveBeenCalledWith('user-1', ['CLIENTS']);
    });
});

describe('PostgresSystemModuleRepository', () => {
    const typeorm = { find: jest.fn() };
    const repository = new PostgresSystemModuleRepository(typeorm as unknown as Repository<SystemModuleRecord>);

    it('reads the enabled modules', async () => {
        typeorm.find.mockResolvedValue([new SystemModuleRecordMapper().normalize(aModule('SAVINGS', 'wallet'))]);

        const [module] = await repository.getEnabled();

        expect(module.icon.toString()).toBe('wallet');
        expect(typeorm.find).toHaveBeenCalledWith({ where: { enabled: true }, order: { name: 'ASC' } });
    });

    it('turns a database failure into a 500', async () => {
        typeorm.find.mockRejectedValue(new Error('down'));

        expect((await exceptionOf(() => repository.getEnabled())).getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
});

describe('SystemModuleController', () => {
    it("gives the user's modules, marking the default one", async () => {
        const queries = fakeBus().on(GetUserSystemModulesQuery, () => ({
            modules: [aModule('NATILLERA', 'piggy-bank'), aModule('SAVINGS', 'wallet')],
            defaultModule: 'SAVINGS',
        }));
        const controller = new SystemModuleController(queries);

        await expect(
            controller.getForCurrentUser({ user: { sub: 'user-1', email: 'a@b.co' } } as never),
        ).resolves.toEqual([
            { name: 'NATILLERA', icon: 'piggy-bank', enabled: true, isDefault: false },
            { name: 'SAVINGS', icon: 'wallet', enabled: true, isDefault: true },
        ]);
    });
});

describe('SystemModuleAccessGuard', () => {
    class Controller {
        @RequireSystemModule('CLIENTS', 'NATILLERA')
        public restricted(): void {}

        public open(): void {}
    }
    const request = { user: { sub: 'user-1', email: 'a@b.co' } };
    let hasModule: boolean;
    const bus = fakeBus().on(UserHasSystemModuleQuery, () => hasModule);
    const guard = new SystemModuleAccessGuard(new Reflector(), bus);
    const controller = new Controller();

    beforeEach(() => {
        bus.execute.mockClear();
    });

    it('lets in a user with one of the required modules', async () => {
        hasModule = true;

        await expect(guard.canActivate(httpContext(request, controller.restricted, Controller))).resolves.toBe(true);
        expect(bus.sent(UserHasSystemModuleQuery)[0]).toEqual(
            new UserHasSystemModuleQuery('user-1', ['CLIENTS', 'NATILLERA']),
        );
    });

    it('forbids a user without the required modules', async () => {
        hasModule = false;

        const error = await exceptionOf(() =>
            guard.canActivate(httpContext(request, controller.restricted, Controller)),
        );

        expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
        expect(error.message).toContain('CLIENTS');
    });

    it('lets in any user where no module is required', async () => {
        await expect(guard.canActivate(httpContext(request, controller.open, Controller))).resolves.toBe(true);
        expect(bus.execute).not.toHaveBeenCalled();
    });
});
