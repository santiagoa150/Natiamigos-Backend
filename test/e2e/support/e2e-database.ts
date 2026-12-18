/**
 * The PostgreSQL database the e2e tests run against: created and migrated before the tests and dropped after them.
 * Override it with E2E_POSTGRES_URI. Its name must contain "e2e", so the tests never drop a real database.
 */
export const E2E_POSTGRES_URI =
    process.env.E2E_POSTGRES_URI ?? 'postgresql://natiamigos:natiamigos@localhost:5432/natiamigos_e2e';

/**
 * Splits the e2e database URI into the database name and a URI to the server's `postgres` database, from which the
 * e2e database is created and dropped.
 * @throws Error if the database name does not contain "e2e".
 */
export function e2eDatabase(): { name: string; adminUri: string } {
    const url = new URL(E2E_POSTGRES_URI);
    const name = decodeURIComponent(url.pathname.slice(1));
    if (!/^[a-z0-9_]*e2e[a-z0-9_]*$/.test(name)) {
        throw new Error(
            `The e2e database "${name}" must be lowercase and contain "e2e": it is dropped after the tests.`,
        );
    }
    url.pathname = '/postgres';
    return { name, adminUri: url.toString() };
}
