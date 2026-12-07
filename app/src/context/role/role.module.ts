import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { RoleApp } from './app/role.app';
import { GetRoleByNameQueryHandler } from './app/query/get-role-by-name.query-handler';
import { ROLE_REPOSITORY } from './domain/port/role.repository';
import { RoleRecord } from './infra/adapter/postgres/role.entity';
import { RoleModuleRecord } from './infra/adapter/postgres/role-module.entity';
import { PostgresRoleRepository } from './infra/adapter/postgres/role.repository';

@Module({
    imports: [SharedModule, TypeOrmModule.forFeature([RoleRecord, RoleModuleRecord])],
    providers: [{ provide: ROLE_REPOSITORY, useClass: PostgresRoleRepository }, RoleApp, GetRoleByNameQueryHandler],
})
export class RoleModule {}
