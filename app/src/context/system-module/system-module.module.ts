import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { SystemModuleApp } from './app/system-module.app';
import { GetEnabledSystemModulesQueryHandler } from './app/query/get-enabled-system-modules.query-handler';
import { SYSTEM_MODULE_REPOSITORY } from './domain/port/system-module.repository';
import { SystemModuleRecord } from './infra/adapter/postgres/system-module.entity';
import { PostgresSystemModuleRepository } from './infra/adapter/postgres/system-module.repository';
import { SystemModuleSeeder } from './infra/adapter/nestjs/system-module.seeder';
import { SystemModuleController } from './infra/entry-point/http/system-module.controller';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([SystemModuleRecord])],
    controllers: [SystemModuleController],
    providers: [
        { provide: SYSTEM_MODULE_REPOSITORY, useClass: PostgresSystemModuleRepository },
        SystemModuleApp,
        GetEnabledSystemModulesQueryHandler,
        SystemModuleSeeder,
    ],
})
export class SystemModuleModule {}
