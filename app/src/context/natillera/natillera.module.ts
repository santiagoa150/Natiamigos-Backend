import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { NatilleraApp } from './app/natillera.app';
import { AddClientToActiveNatilleraCommandHandler } from './app/command/add-client-to-active-natillera.command-handler';
import { CreateNatilleraCommandHandler } from './app/command/create-natillera.command-handler';
import { FinishNatilleraCommandHandler } from './app/command/finish-natillera.command-handler';
import { RemoveClientFromActiveNatilleraCommandHandler } from './app/command/remove-client-from-active-natillera.command-handler';
import { EnsureActiveNatilleraAcceptsClientQueryHandler } from './app/query/ensure-active-natillera-accepts-client.query-handler';
import { EnsureNatilleraAcceptsContributionQueryHandler } from './app/query/ensure-natillera-accepts-contribution.query-handler';
import { GetNatillerasQueryHandler } from './app/query/get-natilleras.query-handler';
import { GetNatilleraClientIdsQueryHandler } from './app/query/get-natillera-client-ids.query-handler';
import { GetNatilleraYearsMissingHolderQueryHandler } from './app/query/get-natillera-years-missing-holder.query-handler';
import { GetNatilleraSummaryQueryHandler } from './app/query/get-natillera-summary.query-handler';
import { GetActiveNatilleraSummaryQueryHandler } from './app/query/get-active-natillera-summary.query-handler';
import { NATILLERA_REPOSITORY } from './domain/port/natillera.repository';
import { NatilleraRecord } from './infra/adapter/postgres/natillera.entity';
import { NatilleraClientRecord } from './infra/adapter/postgres/natillera-client.entity';
import { PostgresNatilleraRepository } from './infra/adapter/postgres/natillera.repository';
import { NatilleraController } from './infra/entry-point/http/natillera.controller';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([NatilleraRecord, NatilleraClientRecord])],
    controllers: [NatilleraController],
    providers: [
        { provide: NATILLERA_REPOSITORY, useClass: PostgresNatilleraRepository },
        NatilleraApp,
        CreateNatilleraCommandHandler,
        FinishNatilleraCommandHandler,
        AddClientToActiveNatilleraCommandHandler,
        RemoveClientFromActiveNatilleraCommandHandler,
        GetNatillerasQueryHandler,
        GetNatilleraClientIdsQueryHandler,
        GetNatilleraSummaryQueryHandler,
        GetNatilleraYearsMissingHolderQueryHandler,
        GetActiveNatilleraSummaryQueryHandler,
        EnsureActiveNatilleraAcceptsClientQueryHandler,
        EnsureNatilleraAcceptsContributionQueryHandler,
    ],
})
export class NatilleraModule {}
