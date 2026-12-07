import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { Natillera } from '../../domain/natillera';
import { CreateNatilleraCommand } from './create-natillera.command';

/**
 * CreateNatilleraCommandHandler handles the CreateNatilleraCommand, delegating to the NatilleraApp use case.
 */
@CommandHandler(CreateNatilleraCommand)
export class CreateNatilleraCommandHandler implements ICommandHandler<CreateNatilleraCommand> {
    /**
     * @param _natilleraApp - The application service used to create natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the command, starting the natillera of a year.
     * @param command - The command carrying the natillera data.
     * @returns The newly created natillera.
     */
    public async execute(command: CreateNatilleraCommand): Promise<Natillera> {
        return this._natilleraApp.create(command.year, command.terms, command.clientIds, command.status);
    }
}
