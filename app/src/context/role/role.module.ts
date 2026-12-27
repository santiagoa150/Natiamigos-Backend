import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { RoleApp } from './app/role.app';
import { EnsureRoleExistsQueryHandler } from './app/query/ensure-role-exists.query-handler';
import { GetRoleModulesQueryHandler } from './app/query/get-role-modules.query-handler';
import { ROLE_REPOSITORY } from './domain/port/role.repository';
import { RoleRecord } from './infra/adapter/postgres/role.entity';
import { RoleModuleRecord } from './infra/adapter/postgres/role-module.entity';
import { PostgresRoleRepository } from './infra/adapter/postgres/role.repository';

@Module({
    imports: [SharedModule, TypeOrmModule.forFeature([RoleRecord, RoleModuleRecord])],
    providers: [
        { provide: ROLE_REPOSITORY, useClass: PostgresRoleRepository },
        RoleApp,
        EnsureRoleExistsQueryHandler,
        GetRoleModulesQueryHandler,
    ],
})
export class RoleModule {}
