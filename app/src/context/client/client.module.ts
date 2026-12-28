import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { ClientApp } from './app/client.app';
import { RegisterClientCommandHandler } from './app/command/register-client.command-handler';
import { UpdateClientCommandHandler } from './app/command/update-client.command-handler';
import { GetClientsQueryHandler } from './app/query/get-clients.query-handler';
import { GetClientQueryHandler } from './app/query/get-client.query-handler';
import { GetClientDependentsQueryHandler } from './app/query/get-client-dependents.query-handler';
import { GetClientHoldersQueryHandler } from './app/query/get-client-holders.query-handler';
import { GetClientsByIdsQueryHandler } from './app/query/get-clients-by-ids.query-handler';
import { GetExistingClientIdsQueryHandler } from './app/query/get-existing-client-ids.query-handler';
import { CLIENT_REPOSITORY } from './domain/port/client.repository';
import { ClientRecord } from './infra/adapter/postgres/client.entity';
import { PostgresClientRepository } from './infra/adapter/postgres/client.repository';
import { ClientController } from './infra/entry-point/http/client.controller';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([ClientRecord])],
    controllers: [ClientController],
    providers: [
        { provide: CLIENT_REPOSITORY, useClass: PostgresClientRepository },
        ClientApp,
        RegisterClientCommandHandler,
        UpdateClientCommandHandler,
        GetClientsQueryHandler,
        GetClientQueryHandler,
        GetClientsByIdsQueryHandler,
        GetClientDependentsQueryHandler,
        GetClientHoldersQueryHandler,
        GetExistingClientIdsQueryHandler,
    ],
})
export class ClientModule {}
