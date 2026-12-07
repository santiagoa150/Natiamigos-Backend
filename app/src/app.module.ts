import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '../../lib/shared/src/shared.module';
import { EnvSchema } from './env.schema';
import { resolve } from 'path';
import { AuthModule } from './context/auth/auth.module';
import { UserModule } from './context/user/user.module';
import { SystemModuleModule } from './context/system-module/system-module.module';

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
                type: 'postgres',
                url: configService.get<string>('POSTGRES_URI'),
                autoLoadEntities: true,
                synchronize: configService.get<boolean>('POSTGRES_SYNCHRONIZE'),
            }),
        }),
        AuthModule,
        UserModule,
        SystemModuleModule,
    ],
    controllers: [],
    providers: [],
})
export class AppModule {}
