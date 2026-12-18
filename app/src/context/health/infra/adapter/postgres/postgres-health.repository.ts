import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { HealthRepository } from '../../../domain/port/health.repository';

/** How long the database has to answer before it is taken as down. */
export const DATABASE_CHECK_TIMEOUT_MS = 3_000;

/**
 * PostgresHealthRepository checks the PostgreSQL database with a trivial query on the application's connections.
 */
@Injectable()
export class PostgresHealthRepository implements HealthRepository {
    /**
     * @param _dataSource - The application's connection to PostgreSQL.
     */
    constructor(@InjectDataSource() private readonly _dataSource: DataSource) {}

    /**
     * @inheritDoc
     */
    public async isDatabaseReachable(): Promise<boolean> {
        let timer: NodeJS.Timeout | undefined;
        const timeout = new Promise<boolean>((resolve) => {
            timer = setTimeout(() => resolve(false), DATABASE_CHECK_TIMEOUT_MS);
        });
        const query = this._dataSource.query('SELECT 1').then(
            () => true,
            () => false,
        );
        try {
            return await Promise.race([query, timeout]);
        } finally {
            clearTimeout(timer);
        }
    }
}
