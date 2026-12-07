import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { Natillera } from '../../domain/natillera';
import { AddClientToActiveNatilleraCommand } from './add-client-to-active-natillera.command';

/**
 * AddClientToActiveNatilleraCommandHandler handles the AddClientToActiveNatilleraCommand, delegating to the
 * NatilleraApp use case.
 */
@CommandHandler(AddClientToActiveNatilleraCommand)
export class AddClientToActiveNatilleraCommandHandler implements ICommandHandler<AddClientToActiveNatilleraCommand> {
    /**
     * @param _natilleraApp - The application service used to add clients to natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the command, adding the client to the active natillera.
     * @param command - The command carrying the identifier of the client.
     * @returns The active natillera, with the client.
     */
    public async execute(command: AddClientToActiveNatilleraCommand): Promise<Natillera> {
        return this._natilleraApp.addClientToActive(command.clientId);
    }
}
