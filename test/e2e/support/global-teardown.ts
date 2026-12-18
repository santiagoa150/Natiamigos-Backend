import { Client } from 'pg';
import { e2eDatabase } from './e2e-database';

/**
 * Drops the e2e database. Set E2E_KEEP_DATABASE=true to keep it and look at what the tests left.
 */
export default async function globalTeardown(): Promise<void> {
    if (process.env.E2E_KEEP_DATABASE === 'true') {
        return;
    }
    const { name, adminUri } = e2eDatabase();
    const admin = new Client({ connectionString: adminUri });
    await admin.connect();
    try {
        await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    } finally {
        await admin.end();
    }
}
