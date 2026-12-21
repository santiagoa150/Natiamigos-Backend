import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { ApiKeyApp } from './app/api-key.app';
import { LoginApp } from './app/login.app';
import { SessionApp } from './app/session.app';
import { LoginCommandHandler } from './app/command/login.command-handler';
import { LogoutCommandHandler } from './app/command/logout.command-handler';
import { RefreshTokenCommandHandler } from './app/command/refresh-token.command-handler';
import { ValidateAccessTokenCommandHandler } from './app/command/validate-access-token.command-handler';
import { ValidateApiKeyCommandHandler } from './app/command/validate-api-key.command-handler';
import { AuthErrorMessages } from './domain/error/auth-error.constant';
import { API_KEY_REPOSITORY } from './domain/port/api-key.repository';
import { AUTH_SESSION_REPOSITORY } from './domain/port/auth-session.repository';
import { TOKEN_REPOSITORY } from './domain/port/token.repository';
import { AuthController } from './infra/entry-point/http/auth.controller';
import { ApiKeyGuard } from './infra/adapter/nestjs/api-key.guard';
import { JwtAuthGuard } from './infra/adapter/nestjs/jwt-auth.guard';
import { NestApiKeyRepository } from './infra/adapter/nestjs/api-key.repository';
import { NestJwtRepository } from './infra/adapter/nestjs/jwt.repository';
import { RefreshTokenCookie } from './infra/adapter/nestjs/refresh-token.cookie';
import { AuthSessionRecord } from './infra/adapter/postgres/auth-session.entity';
import { PostgresAuthSessionRepository } from './infra/adapter/postgres/auth-session.repository';

@Module({
    imports: [
        SharedModule,
        JwtModule.register({}),
        TypeOrmModule.forFeature([AuthSessionRecord]),
        ThrottlerModule.forRoot({
            throttlers: [{ name: 'default', ttl: 60_000, limit: 30 }],
            errorMessage: AuthErrorMessages.tooManyRequests(),
        }),
    ],
    controllers: [AuthController],
    providers: [
        { provide: API_KEY_REPOSITORY, useClass: NestApiKeyRepository },
        { provide: TOKEN_REPOSITORY, useClass: NestJwtRepository },
        { provide: AUTH_SESSION_REPOSITORY, useClass: PostgresAuthSessionRepository },
        ApiKeyApp,
        LoginApp,
        SessionApp,
        ValidateAccessTokenCommandHandler,
        ValidateApiKeyCommandHandler,
        LoginCommandHandler,
        LogoutCommandHandler,
        RefreshTokenCommandHandler,
        ApiKeyGuard,
        JwtAuthGuard,
        RefreshTokenCookie,
    ],
    exports: [ApiKeyGuard, JwtAuthGuard],
})
export class AuthModule {}
