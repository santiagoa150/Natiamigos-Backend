import { IQuery } from '@nestjs/cqrs';

/**
 * ValidateAccessTokenQuery carries the access token to be validated.
 */
export class ValidateAccessTokenQuery implements IQuery {
    /**
     * @param accessToken - The access token to validate.
     */
    constructor(public readonly accessToken: string) {}
}
