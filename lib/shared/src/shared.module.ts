import { Logger, Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import type { Request, Response } from 'express';
import { ClsModule, ClsService } from 'nestjs-cls';
import { v4 as uuid } from 'uuid';
import { CRYPTO_REPOSITORY } from './domain/port/crypto.repository';
import { LOCK_REPOSITORY } from './domain/port/lock.repository';
import { Argon2Repository } from './infra/adapter/crypto/argon2.repository';
import { PostgresLockRepository } from './infra/adapter/postgres/postgres-lock.repository';

const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Is a module that provides shared services and utilities across the application.
 */
@Module({
    exports: [CqrsModule, ClsModule, CRYPTO_REPOSITORY, LOCK_REPOSITORY],
    imports: [
        CqrsModule,
        ClsModule.forRoot({
            global: true,
            middleware: {
                mount: true,
                generateId: true,
                idGenerator: (req: Request) => (req.headers[REQUEST_ID_HEADER] as string) || uuid(),
                setup: (cls: ClsService, _req: Request, res: Response) => {
                    res.setHeader(REQUEST_ID_HEADER, cls.getId());
                },
            },
        }),
    ],
    providers: [
        Logger,
        { provide: CRYPTO_REPOSITORY, useClass: Argon2Repository },
        { provide: LOCK_REPOSITORY, useClass: PostgresLockRepository },
    ],
})
export class SharedModule {}
