import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '@shared/shared.module';
import { EnvSchema } from './env.schema';
import { buildPostgresOptions } from './database/postgres.options';
import { resolve } from 'path';
import { AuthModule } from './context/auth/auth.module';
import { UserModule } from './context/user/user.module';
import { SystemModuleModule } from './context/system-module/system-module.module';
import { RoleModule } from './context/role/role.module';
import { NatilleraModule } from './context/natillera/natillera.module';
import { ClientModule } from './context/client/client.module';
import { ContributionModule } from './context/contribution/contribution.module';
import { RaffleModule } from './context/raffle/raffle.module';
import { HealthModule } from './context/health/health.module';

@Module({
    imports: [
        SharedModule,
        ConfigModule.forRoot({
            isGlobal: true,
            validationSchema: EnvSchema,
            envFilePath: resolve(process.cwd(), 'app/src/.env'),
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                ...buildPostgresOptions(configService.getOrThrow<string>('POSTGRES_URI')),
                autoLoadEntities: true,
                migrationsRun: configService.get<boolean>('POSTGRES_MIGRATIONS_RUN'),
            }),
        }),
        AuthModule,
        UserModule,
        RoleModule,
        SystemModuleModule,
        NatilleraModule,
        ClientModule,
        ContributionModule,
        RaffleModule,
        HealthModule,
    ],
    controllers: [],
    providers: [],
})
export class AppModule {}
