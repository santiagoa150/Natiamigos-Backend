import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { NatilleraApp } from './app/natillera.app';
import { CreateNatilleraCommandHandler } from './app/command/create-natillera.command-handler';
import { FinishNatilleraCommandHandler } from './app/command/finish-natillera.command-handler';
import { GetNatillerasQueryHandler } from './app/query/get-natilleras.query-handler';
import { NATILLERA_REPOSITORY } from './domain/port/natillera.repository';
import { NatilleraRecord } from './infra/adapter/postgres/natillera.entity';
import { PostgresNatilleraRepository } from './infra/adapter/postgres/natillera.repository';
import { NatilleraController } from './infra/entry-point/http/natillera.controller';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([NatilleraRecord])],
    controllers: [NatilleraController],
    providers: [
        { provide: NATILLERA_REPOSITORY, useClass: PostgresNatilleraRepository },
        NatilleraApp,
        CreateNatilleraCommandHandler,
        FinishNatilleraCommandHandler,
        GetNatillerasQueryHandler,
    ],
})
export class NatilleraModule {}
