import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { SystemModuleApp } from './app/system-module.app';
import { GetUserSystemModulesQueryHandler } from './app/query/get-user-system-modules.query-handler';
import { UserHasSystemModuleQueryHandler } from './app/query/user-has-system-module.query-handler';
import { SYSTEM_MODULE_REPOSITORY } from './domain/port/system-module.repository';
import { SystemModuleRecord } from './infra/adapter/postgres/system-module.entity';
import { PostgresSystemModuleRepository } from './infra/adapter/postgres/system-module.repository';
import { SystemModuleController } from './infra/entry-point/http/system-module.controller';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([SystemModuleRecord])],
    controllers: [SystemModuleController],
    providers: [
        { provide: SYSTEM_MODULE_REPOSITORY, useClass: PostgresSystemModuleRepository },
        SystemModuleApp,
        GetUserSystemModulesQueryHandler,
        UserHasSystemModuleQueryHandler,
    ],
})
export class SystemModuleModule {}
