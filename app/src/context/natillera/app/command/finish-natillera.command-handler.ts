import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { Natillera } from '../../domain/natillera';
import { FinishNatilleraCommand } from './finish-natillera.command';

/**
 * FinishNatilleraCommandHandler handles the FinishNatilleraCommand, delegating to the NatilleraApp use case.
 */
@CommandHandler(FinishNatilleraCommand)
export class FinishNatilleraCommandHandler implements ICommandHandler<FinishNatilleraCommand> {
    /**
     * @param _natilleraApp - The application service used to finish natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the command, finishing the natillera of a year.
     * @param command - The command carrying the year of the natillera.
     * @returns The finished natillera.
     */
    public async execute(command: FinishNatilleraCommand): Promise<Natillera> {
        return this._natilleraApp.finish(command.year);
    }
}
