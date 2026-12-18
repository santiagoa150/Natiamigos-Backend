export const HEALTH_REPOSITORY = Symbol('HEALTH_REPOSITORY');

/**
 * HealthRepository checks the dependencies the API cannot work without.
 */
export interface HealthRepository {
    /**
     * Checks that the database answers a trivial query in time.
     * @returns Whether it answered; a failure or a timeout is false, never an error.
     */
    isDatabaseReachable(): Promise<boolean>;
}
