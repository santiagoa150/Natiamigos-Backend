import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { E2E_POSTGRES_URI, e2eDatabase } from './e2e-database';

/**
 * Creates the e2e database from scratch and applies the migrations with the TypeORM CLI, the same way they are applied
 * outside the app (`yarn migration:run`), so the tests also prove the migrations run.
 */
export default async function globalSetup(): Promise<void> {
    const { name, adminUri } = e2eDatabase();
    const admin = new Client({ connectionString: adminUri });
    await admin.connect();
    try {
        await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
        await admin.query(`CREATE DATABASE "${name}"`);
    } finally {
        await admin.end();
    }

    const root = resolve(__dirname, '..', '..', '..');
    execFileSync(
        process.execPath,
        [
            require.resolve('typeorm/cli-ts-node-commonjs'),
            'migration:run',
            '-d',
            resolve(root, 'app/src/database/data-source.ts'),
        ],
        {
            cwd: root,
            env: { ...process.env, POSTGRES_URI: E2E_POSTGRES_URI, TS_NODE_TRANSPILE_ONLY: 'true' },
            stdio: 'pipe',
        },
    );
}
