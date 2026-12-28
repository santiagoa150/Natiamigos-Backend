import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { CloseRaffleSelectionCommandHandler } from './app/command/close-raffle-selection.command-handler';
import { FinishRaffleCommandHandler } from './app/command/finish-raffle.command-handler';
import { StartRaffleCommandHandler } from './app/command/start-raffle.command-handler';
import { GetRaffleQueryHandler } from './app/query/get-raffle.query-handler';
import { GetRafflesQueryHandler } from './app/query/get-raffles.query-handler';
import { NatilleraHasOpenRaffleQueryHandler } from './app/query/natillera-has-open-raffle.query-handler';
import { RaffleApp } from './app/raffle.app';
import { RAFFLE_REPOSITORY } from './domain/port/raffle.repository';
import { RaffleParticipantRecord } from './infra/adapter/postgres/raffle-participant.entity';
import { RaffleTicketRecord } from './infra/adapter/postgres/raffle-ticket.entity';
import { RaffleRecord } from './infra/adapter/postgres/raffle.entity';
import { PostgresRaffleRepository } from './infra/adapter/postgres/raffle.repository';
import { RaffleController } from './infra/entry-point/http/raffle.controller';

@Module({
    imports: [
        SharedModule,
        AuthModule,
        TypeOrmModule.forFeature([RaffleRecord, RaffleParticipantRecord, RaffleTicketRecord]),
    ],
    controllers: [RaffleController],
    providers: [
        { provide: RAFFLE_REPOSITORY, useClass: PostgresRaffleRepository },
        RaffleApp,
        StartRaffleCommandHandler,
        CloseRaffleSelectionCommandHandler,
        FinishRaffleCommandHandler,
        GetRafflesQueryHandler,
        GetRaffleQueryHandler,
        NatilleraHasOpenRaffleQueryHandler,
    ],
})
export class RaffleModule {}
