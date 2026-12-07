import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AccessTokenApp } from '../access-token.app';
import { TokenPayload } from '../../domain/port/token.repository';
import { ValidateAccessTokenCommand } from './validate-access-token.command';

/**
 * ValidateAccessTokenCommandHandler handles the ValidateAccessTokenCommand, delegating to the AccessTokenApp use case.
 */
@CommandHandler(ValidateAccessTokenCommand)
export class ValidateAccessTokenCommandHandler implements ICommandHandler<ValidateAccessTokenCommand> {
    /**
     * @param _accessTokenApp - The application service used to validate access tokens.
     */
    constructor(private readonly _accessTokenApp: AccessTokenApp) {}

    /**
     * Executes the command, validating the given access token.
     * @param command - The command carrying the access token to validate.
     * @returns The decoded token payload.
     */
    public async execute(command: ValidateAccessTokenCommand): Promise<TokenPayload> {
        return this._accessTokenApp.validate(command.accessToken);
    }
}
