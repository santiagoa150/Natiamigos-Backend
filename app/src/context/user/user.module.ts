import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { UserApp } from './app/user.app';
import { USER_REPOSITORY } from './domain/port/user.repository';
import { RegisterUserCommandHandler } from './app/command/register-user.command-handler';
import { GetUserByEmailQueryHandler } from './app/query/get-user-by-email.query-handler';
import { GetUserByIdQueryHandler } from './app/query/get-user-by-id.query-handler';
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
        GetUserByEmailQueryHandler,
        GetUserByIdQueryHandler,
    ],
    exports: [UserApp],
})
export class UserModule {}
