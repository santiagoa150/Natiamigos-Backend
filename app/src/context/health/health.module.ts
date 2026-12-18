import { Module } from '@nestjs/common';
import { SharedModule } from '@shared/shared.module';
import { HealthApp } from './app/health.app';
import { GetHealthQueryHandler } from './app/query/get-health.query-handler';
import { HEALTH_REPOSITORY } from './domain/port/health.repository';
import { PostgresHealthRepository } from './infra/adapter/postgres/postgres-health.repository';
import { HealthController } from './infra/entry-point/http/health.controller';

@Module({
    imports: [SharedModule],
    controllers: [HealthController],
    providers: [{ provide: HEALTH_REPOSITORY, useClass: PostgresHealthRepository }, HealthApp, GetHealthQueryHandler],
})
export class HealthModule {}
