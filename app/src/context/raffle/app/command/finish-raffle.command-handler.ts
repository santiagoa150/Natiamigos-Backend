import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Raffle } from '../../domain/raffle';
import { RaffleApp } from '../raffle.app';
import { FinishRaffleCommand } from './finish-raffle.command';

/**
 * FinishRaffleCommandHandler handles the FinishRaffleCommand, delegating to the RaffleApp.
 */
@CommandHandler(FinishRaffleCommand)
export class FinishRaffleCommandHandler implements ICommandHandler<FinishRaffleCommand> {
    /**
     * @param _raffleApp - The application service used to finish raffles.
     */
    constructor(private readonly _raffleApp: RaffleApp) {}

    /**
     * Executes the command, finishing the raffle.
     * @param command - The command carrying the raffle and its profit.
     * @returns The finished raffle.
     */
    public async execute(command: FinishRaffleCommand): Promise<Raffle> {
        return this._raffleApp.finish(command.natilleraId, command.raffleId, command.profit, command.userId);
    }
}
