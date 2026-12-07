import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { ContributionApp } from './app/contribution.app';
import { ClearContributionCommandHandler } from './app/command/clear-contribution.command-handler';
import { RecordContributionCommandHandler } from './app/command/record-contribution.command-handler';
import { ClientHasContributionsQueryHandler } from './app/query/client-has-contributions.query-handler';
import { GetClientStatementQueryHandler } from './app/query/get-client-statement.query-handler';
import { GetConsolidatedQueryHandler } from './app/query/get-consolidated.query-handler';
import { GetUserStatementQueryHandler } from './app/query/get-user-statement.query-handler';
import { CONTRIBUTION_REPOSITORY } from './domain/port/contribution.repository';
import { ContributionRecord } from './infra/adapter/postgres/contribution.entity';
import { PostgresContributionRepository } from './infra/adapter/postgres/contribution.repository';
import { ContributionController } from './infra/entry-point/http/contribution.controller';
import { UserContributionController } from './infra/entry-point/http/user-contribution.controller';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([ContributionRecord])],
    controllers: [ContributionController, UserContributionController],
    providers: [
        { provide: CONTRIBUTION_REPOSITORY, useClass: PostgresContributionRepository },
        ContributionApp,
        RecordContributionCommandHandler,
        ClearContributionCommandHandler,
        GetConsolidatedQueryHandler,
        GetClientStatementQueryHandler,
        GetUserStatementQueryHandler,
        ClientHasContributionsQueryHandler,
    ],
})
export class ContributionModule {}
