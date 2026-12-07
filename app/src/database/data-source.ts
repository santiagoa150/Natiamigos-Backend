import 'reflect-metadata';
// Resolves the tsconfig path aliases (@shared/*) that the entities import, since ts-node does not.
import 'tsconfig-paths/register';
import { config } from 'dotenv';
import { extname, join, resolve } from 'path';
import { DataSource } from 'typeorm';
import { buildPostgresOptions } from './postgres.options';

/**
 * DataSource used only by the TypeORM CLI (see the `migration:*` scripts in package.json).
 * The application builds its own connection in AppModule; both share buildPostgresOptions.
 * Variables already present in the environment take precedence over app/src/.env.
 */
config({ path: resolve(process.cwd(), 'app/src/.env'), quiet: true });

const url = process.env.POSTGRES_URI;
if (!url) {
    throw new Error('POSTGRES_URI is not defined. Set it in app/src/.env or in the environment.');
}

export default new DataSource({
    ...buildPostgresOptions(url),
    entities: [join(__dirname, '..', 'context', '**', `*.entity${extname(__filename)}`)],
});
