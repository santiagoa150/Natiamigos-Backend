import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ClientApp } from '../client.app';
import { Client } from '../../domain/client';
import { RegisterClientCommand } from './register-client.command';

/**
 * RegisterClientCommandHandler handles the RegisterClientCommand, delegating to the ClientApp use case.
 */
@CommandHandler(RegisterClientCommand)
export class RegisterClientCommandHandler implements ICommandHandler<RegisterClientCommand> {
    /**
     * @param _clientApp - The application service used to register clients.
     */
    constructor(private readonly _clientApp: ClientApp) {}

    /**
     * Executes the command, registering a new client.
     * @param command - The command carrying the client data.
     * @returns The newly registered client.
     */
    public async execute(command: RegisterClientCommand): Promise<Client> {
        return this._clientApp.register(command.name, command.phone, command.joinActiveNatillera, command.holderId);
    }
}
