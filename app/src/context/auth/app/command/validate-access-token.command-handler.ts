import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SessionApp } from '../session.app';
import type { TokenPayload } from '../../domain/port/token.repository';
import { ValidateAccessTokenCommand } from './validate-access-token.command';

/**
 * ValidateAccessTokenCommandHandler handles the ValidateAccessTokenCommand, delegating to the SessionApp.
 */
@CommandHandler(ValidateAccessTokenCommand)
export class ValidateAccessTokenCommandHandler implements ICommandHandler<ValidateAccessTokenCommand> {
    /**
     * @param _sessionApp - The application service used to validate access tokens.
     */
    constructor(private readonly _sessionApp: SessionApp) {}

    /**
     * Executes the command, validating the given access token.
     * @param command - The command carrying the access token to validate.
     * @returns The decoded token payload.
     */
    public async execute(command: ValidateAccessTokenCommand): Promise<TokenPayload> {
        return this._sessionApp.validate(command.accessToken);
    }
}
