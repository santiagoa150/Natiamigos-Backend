import { ICommand } from '@nestjs/cqrs';

/**
 * ValidateAccessTokenCommand carries the access token to be validated.
 */
export class ValidateAccessTokenCommand implements ICommand {
    /**
     * @param accessToken - The access token to validate.
     */
    constructor(public readonly accessToken: string) {}
}
