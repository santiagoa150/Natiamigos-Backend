import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { Natillera } from '../../domain/natillera';
import { RemoveClientFromActiveNatilleraCommand } from './remove-client-from-active-natillera.command';

/**
 * RemoveClientFromActiveNatilleraCommandHandler handles the RemoveClientFromActiveNatilleraCommand, delegating to the
 * NatilleraApp use case.
 */
@CommandHandler(RemoveClientFromActiveNatilleraCommand)
export class RemoveClientFromActiveNatilleraCommandHandler implements ICommandHandler<RemoveClientFromActiveNatilleraCommand> {
    /**
     * @param _natilleraApp - The application service used to remove clients from natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the command, removing the client from the active natillera.
     * @param command - The command carrying the identifier of the client.
     * @returns The active natillera, without the client.
     */
    public async execute(command: RemoveClientFromActiveNatilleraCommand): Promise<Natillera> {
        return this._natilleraApp.removeClientFromActive(command.clientId);
    }
}
