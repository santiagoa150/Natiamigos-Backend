import { Inject, Injectable } from '@nestjs/common';
import { Health } from '../domain/health';
import { HEALTH_REPOSITORY } from '../domain/port/health.repository';
import type { HealthRepository } from '../domain/port/health.repository';

/**
 * HealthApp orchestrates the health use cases.
 */
@Injectable()
export class HealthApp {
    /**
     * @param _repository - Checks the dependencies of the API.
     */
    constructor(@Inject(HEALTH_REPOSITORY) private readonly _repository: HealthRepository) {}

    /**
     * Checks the API and its dependencies.
     * @returns The health of the API.
     */
    public async check(): Promise<Health> {
        return Health.of(await this._repository.isDatabaseReachable());
    }
}
