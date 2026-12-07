import { extname, join } from 'path';
import type { DataSourceOptions } from 'typeorm';

/**
 * Glob matching every migration file, using this file's own extension: the `.ts` sources when run through
 * ts-node (TypeORM CLI) and the compiled `.js` files when the application runs from `dist`, never the
 * emitted `.d.ts` files.
 */
const MIGRATIONS_GLOB = join(__dirname, 'migrations', `*${extname(__filename)}`);

/**
 * Builds the PostgreSQL options shared by the NestJS application and the TypeORM CLI data source,
 * so both always agree on where the migrations live and how they are tracked.
 * The schema is never synchronized from the entities: every change goes through a migration.
 * @param url - The PostgreSQL connection URI.
 */
export function buildPostgresOptions(url: string): DataSourceOptions {
    return {
        type: 'postgres',
        url,
        synchronize: false,
        migrations: [MIGRATIONS_GLOB],
        migrationsTableName: 'migrations',
    };
}
