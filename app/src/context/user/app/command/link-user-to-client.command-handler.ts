import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { User } from '../../domain/user';
import { UserApp } from '../user.app';
import { LinkUserToClientCommand } from './link-user-to-client.command';

/**
 * LinkUserToClientCommandHandler handles the LinkUserToClientCommand, delegating to the UserApp use case.
 */
@CommandHandler(LinkUserToClientCommand)
export class LinkUserToClientCommandHandler implements ICommandHandler<LinkUserToClientCommand> {
    /**
     * @param _userApp - The application service used to link users to clients.
     */
    constructor(private readonly _userApp: UserApp) {}

    /**
     * Executes the command.
     * @param command - The command carrying the client, the user and who links them.
     * @returns The linked user.
     */
    public async execute(command: LinkUserToClientCommand): Promise<User> {
        return this._userApp.linkToClient(command.clientId, command.userId, command.linkedBy);
    }
}
