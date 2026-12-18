import { HttpStatus, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import { Exception } from '../../../domain/error/exception';
import { SharedErrorMessages } from '../../../domain/error/shared-error.constant';
import { LockRepository } from '../../../domain/port/lock.repository';

/** The most connections the locks hold at once: each one is held by a lock being waited for or held. */
const LOCK_POOL_SIZE = 5;
/** How long work waits for a lock before giving up. */
const LOCK_TIMEOUT_MS = 10_000;
/** The SQLSTATE PostgreSQL answers with when lock_timeout expires. */
const LOCK_NOT_AVAILABLE = '55P03';

/**
 * PostgresLockRepository implements the LockRepository with PostgreSQL session advisory locks, so the lock holds across
 * every instance of the API that uses the same database.
 *
 * The locks live in a small pool of their own: a lock is held on its connection while the work runs on the application's
 * connections, so work waiting for a lock never takes the connections the work holding it needs.
 */
@Injectable()
export class PostgresLockRepository implements LockRepository, OnModuleDestroy {
    private readonly _pool: Pool;

    /**
     * @param configService - Used to read the PostgreSQL connection URI.
     */
    constructor(configService: ConfigService) {
        this._pool = new Pool({
            connectionString: configService.getOrThrow<string>('POSTGRES_URI'),
            max: LOCK_POOL_SIZE,
            options: `-c lock_timeout=${LOCK_TIMEOUT_MS}`,
        });
    }

    /**
     * @inheritDoc
     */
    public async runExclusive<T>(key: string, work: () => Promise<T>): Promise<T> {
        const connection = await this.lock(key);
        try {
            return await work();
        } finally {
            await this.unlock(connection, key);
        }
    }

    /**
     * Closes the pool when the application shuts down.
     */
    public async onModuleDestroy(): Promise<void> {
        await this._pool.end();
    }

    private async lock(key: string): Promise<PoolClient> {
        let connection: PoolClient | undefined;
        try {
            connection = await this._pool.connect();
            await connection.query('SELECT pg_advisory_lock(hashtextextended($1, 0))', [key]);
            return connection;
        } catch (error) {
            connection?.release();
            if ((error as { code?: unknown }).code === LOCK_NOT_AVAILABLE) {
                throw new Exception(SharedErrorMessages.lockTimeout(), HttpStatus.CONFLICT, error);
            }
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    private async unlock(connection: PoolClient, key: string): Promise<void> {
        try {
            await connection.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [key]);
            connection.release();
        } catch (error) {
            // A connection whose lock could not be released is discarded: closing it releases the lock.
            connection.release(error instanceof Error ? error : true);
        }
    }
}
