import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Raffle } from '../../domain/raffle';
import { RaffleApp } from '../raffle.app';
import { StartRaffleCommand } from './start-raffle.command';

/**
 * StartRaffleCommandHandler handles the StartRaffleCommand, delegating to the RaffleApp.
 */
@CommandHandler(StartRaffleCommand)
export class StartRaffleCommandHandler implements ICommandHandler<StartRaffleCommand> {
    /**
     * @param _raffleApp - The application service used to start raffles.
     */
    constructor(private readonly _raffleApp: RaffleApp) {}

    /**
     * Executes the command, starting the raffle.
     * @param command - The command carrying the raffle.
     * @returns The started raffle.
     */
    public async execute(command: StartRaffleCommand): Promise<Raffle> {
        return this._raffleApp.start(command.natilleraId, command.start, command.userId);
    }
}
