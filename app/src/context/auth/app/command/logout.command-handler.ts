import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SessionApp } from '../session.app';
import { LogoutCommand } from './logout.command';

/**
 * LogoutCommandHandler handles the LogoutCommand, delegating to the SessionApp.
 */
@CommandHandler(LogoutCommand)
export class LogoutCommandHandler implements ICommandHandler<LogoutCommand> {
    /**
     * @param _sessionApp - The application service used to end sessions.
     */
    constructor(private readonly _sessionApp: SessionApp) {}

    /**
     * Executes the command, ending the session.
     * @param command - The command carrying the refresh token.
     */
    public async execute(command: LogoutCommand): Promise<void> {
        await this._sessionApp.end(command.refreshToken);
    }
}
