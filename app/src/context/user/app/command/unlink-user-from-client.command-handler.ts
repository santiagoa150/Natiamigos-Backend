import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UserApp } from '../user.app';
import { UnlinkUserFromClientCommand } from './unlink-user-from-client.command';

/**
 * UnlinkUserFromClientCommandHandler handles the UnlinkUserFromClientCommand, delegating to the UserApp use case.
 */
@CommandHandler(UnlinkUserFromClientCommand)
export class UnlinkUserFromClientCommandHandler implements ICommandHandler<UnlinkUserFromClientCommand> {
    /**
     * @param _userApp - The application service used to unlink users from clients.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the command.
     * @param command - The command carrying the client and who unlinks it.
     */
    public async execute(command: UnlinkUserFromClientCommand): Promise<void> {
        return this._userApp.unlinkFromClient(command.clientId, command.unlinkedBy);
    }
}
