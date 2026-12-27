import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { UserApp } from './app/user.app';
import { USER_REPOSITORY } from './domain/port/user.repository';
import { LinkUserToClientCommandHandler } from './app/command/link-user-to-client.command-handler';
import { RegisterUserCommandHandler } from './app/command/register-user.command-handler';
import { UnlinkUserFromClientCommandHandler } from './app/command/unlink-user-from-client.command-handler';
import { GetLinkedUsersQueryHandler } from './app/query/get-linked-users.query-handler';
import { GetUnlinkedUsersQueryHandler } from './app/query/get-unlinked-users.query-handler';
import { GetUserSummaryQueryHandler } from './app/query/get-user-summary.query-handler';
import { VerifyUserCredentialsQueryHandler } from './app/query/verify-user-credentials.query-handler';
import { ClientUserController } from './infra/entry-point/http/client-user.controller';
import { UserController } from './infra/entry-point/http/user.controller';
import { UserRecord } from './infra/adapter/postgres/user.entity';
import { PostgresUserRepository } from './infra/adapter/postgres/user.repository';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([UserRecord])],
    controllers: [UserController, ClientUserController],
    providers: [
        { provide: USER_REPOSITORY, useClass: PostgresUserRepository },
        UserApp,
        RegisterUserCommandHandler,
        GetUserSummaryQueryHandler,
        VerifyUserCredentialsQueryHandler,
        LinkUserToClientCommandHandler,
        UnlinkUserFromClientCommandHandler,
        GetLinkedUsersQueryHandler,
        GetUnlinkedUsersQueryHandler,
    ],
    exports: [UserApp],
})
export class UserModule {}
