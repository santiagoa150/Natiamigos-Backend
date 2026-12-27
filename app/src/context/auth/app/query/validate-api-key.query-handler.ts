import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ApiKeyApp } from '../api-key.app';
import { ValidateApiKeyQuery } from './validate-api-key.query';

/**
 * ValidateApiKeyQueryHandler handles the ValidateApiKeyQuery, delegating to the ApiKeyApp use case.
 */
@QueryHandler(ValidateApiKeyQuery)
export class ValidateApiKeyQueryHandler implements IQueryHandler<ValidateApiKeyQuery> {
    /**
     * @param _apiKeyApp - The application service used to validate API keys.
     */
    constructor(private readonly _apiKeyApp: ApiKeyApp) {}

    /**
     * Executes the query, validating the given API key.
     * @param query - The query carrying the API key to validate.
     * @returns Whether the API key is valid.
     */
    public async execute(query: ValidateApiKeyQuery): Promise<boolean> {
        return this._apiKeyApp.validate(query.apiKey);
    }
}
