import { IQuery } from '@nestjs/cqrs';

/**
 * ValidateApiKeyQuery carries the API key to be validated.
 */
export class ValidateApiKeyQuery implements IQuery {
    /**
     * @param apiKey - The API key to validate.
     */
    constructor(public readonly apiKey: string) {}
}
