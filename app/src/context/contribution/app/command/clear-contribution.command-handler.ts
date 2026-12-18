import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ContributionApp } from '../contribution.app';
import { ClearContributionCommand } from './clear-contribution.command';

/**
 * ClearContributionCommandHandler handles the ClearContributionCommand, delegating to the ContributionApp.
 */
@CommandHandler(ClearContributionCommand)
export class ClearContributionCommandHandler implements ICommandHandler<ClearContributionCommand> {
    /**
     * @param _contributionApp - The application service used to delete contributions.
     */
    constructor(private readonly _contributionApp: ContributionApp) {}

    /**
     * Executes the command, deleting the contribution.
     * @param command - The command carrying the natillera, the client and the month.
     */
    public async execute(command: ClearContributionCommand): Promise<void> {
        await this._contributionApp.clear(command.natilleraId, command.clientId, command.month, command.userId);
    }
}
