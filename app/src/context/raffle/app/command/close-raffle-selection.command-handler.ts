import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Raffle } from '../../domain/raffle';
import { RaffleApp } from '../raffle.app';
import { CloseRaffleSelectionCommand } from './close-raffle-selection.command';

/**
 * CloseRaffleSelectionCommandHandler handles the CloseRaffleSelectionCommand, delegating to the RaffleApp.
 */
@CommandHandler(CloseRaffleSelectionCommand)
export class CloseRaffleSelectionCommandHandler implements ICommandHandler<CloseRaffleSelectionCommand> {
    /**
     * @param _raffleApp - The application service used to close the selection of raffles.
     */
    constructor(private readonly _raffleApp: RaffleApp) {}

    /**
     * Executes the command, closing the selection of numbers of the raffle.
     * @param command - The command carrying the raffle.
     * @returns The raffle, IN_PROGRESS.
     */
    public async execute(command: CloseRaffleSelectionCommand): Promise<Raffle> {
        return this._raffleApp.closeSelection(command.natilleraId, command.raffleId, command.userId);
    }
}
