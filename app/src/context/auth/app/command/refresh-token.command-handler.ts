import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SessionApp } from '../session.app';
import type { IssuedSession } from '../session.app';
import { RefreshTokenCommand } from './refresh-token.command';

/**
 * RefreshTokenCommandHandler handles the RefreshTokenCommand, delegating to the SessionApp.
 */
@CommandHandler(RefreshTokenCommand)
export class RefreshTokenCommandHandler implements ICommandHandler<RefreshTokenCommand> {
    /**
     * @param _sessionApp - The application service used to refresh sessions.
     */
    constructor(private readonly _sessionApp: SessionApp) {}

    /**
     * Executes the command, issuing a new access token and replacing the refresh token.
     * @param command - The command carrying the refresh token.
     * @returns The new tokens of the session.
     */
    public async execute(command: RefreshTokenCommand): Promise<IssuedSession> {
        return this._sessionApp.refresh(command.refreshToken);
    }
}
