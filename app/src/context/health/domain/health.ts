/**
 * DependencyStatus tells whether a dependency of the API answers.
 */
export type DependencyStatus = 'up' | 'down';

/**
 * Health is the state of the API and the dependencies it cannot work without. The API is healthy only while all of them
 * answer.
 */
export class Health {
    /**
     * @param database - Whether the PostgreSQL database answers.
     */
    private constructor(public readonly database: DependencyStatus) {}

    /**
     * Creates the health of the API from what its dependencies answered.
     * @param databaseReachable - Whether the database answered.
     */
    public static of(databaseReachable: boolean): Health {
        return new Health(databaseReachable ? 'up' : 'down');
    }

    /**
     * Whether every dependency answers, so the API can serve requests.
     */
    public get healthy(): boolean {
        return this.database === 'up';
    }
}
