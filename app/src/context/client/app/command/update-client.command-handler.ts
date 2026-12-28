import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ClientApp } from '../client.app';
import { Client } from '../../domain/client';
import { UpdateClientCommand } from './update-client.command';

/**
 * UpdateClientCommandHandler handles the UpdateClientCommand, delegating to the ClientApp use case.
 */
@CommandHandler(UpdateClientCommand)
export class UpdateClientCommandHandler implements ICommandHandler<UpdateClientCommand> {
    /**
     * @param _clientApp - The application service used to update clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the command, changing the name, the phone and the holder of a client.
     * @param command - The command carrying the client's new data.
     * @returns The updated client.
     */
    public async execute(command: UpdateClientCommand): Promise<Client> {
        return this._clientApp.update(command.id, command.name, command.phone, command.holderId);
    }
}
