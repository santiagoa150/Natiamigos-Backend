import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Health } from '../../domain/health';
import { HealthApp } from '../health.app';
import { GetHealthQuery } from './get-health.query';

/**
 * GetHealthQueryHandler handles the GetHealthQuery, delegating to the HealthApp use case.
 */
@QueryHandler(GetHealthQuery)
export class GetHealthQueryHandler implements IQueryHandler<GetHealthQuery> {
    /**
     * @param _healthApp - The application service that checks the health of the API.
     */
    constructor(private readonly _healthApp: HealthApp) {}

    /**
     * Executes the query, checking the API and its dependencies.
     * @returns The health of the API.
     */
    public async execute(): Promise<Health> {
        return this._healthApp.check();
    }
}
