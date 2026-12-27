import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { UserApp } from './app/user.app';
import { USER_REPOSITORY } from './domain/port/user.repository';
import { RegisterUserCommandHandler } from './app/command/register-user.command-handler';
import { GetUserSummaryQueryHandler } from './app/query/get-user-summary.query-handler';
import { VerifyUserCredentialsQueryHandler } from './app/query/verify-user-credentials.query-handler';
import { UserController } from './infra/entry-point/http/user.controller';
import { UserRecord } from './infra/adapter/postgres/user.entity';
import { PostgresUserRepository } from './infra/adapter/postgres/user.repository';

@Module({
    imports: [SharedModule, AuthModule, TypeOrmModule.forFeature([UserRecord])],
    controllers: [UserController],
    providers: [
        { provide: USER_REPOSITORY, useClass: PostgresUserRepository },
        UserApp,
        RegisterUserCommandHandler,
        GetUserSummaryQueryHandler,
        VerifyUserCredentialsQueryHandler,
    ],
    exports: [UserApp],
})
export class UserModule {}
