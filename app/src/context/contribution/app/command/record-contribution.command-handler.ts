import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Contribution } from '../../domain/contribution';
import { ContributionApp } from '../contribution.app';
import { RecordContributionCommand } from './record-contribution.command';

/**
 * RecordContributionCommandHandler handles the RecordContributionCommand, delegating to the ContributionApp.
 */
@CommandHandler(RecordContributionCommand)
export class RecordContributionCommandHandler implements ICommandHandler<RecordContributionCommand> {
    /**
     * @param _contributionApp - The application service used to record contributions.
     */
    constructor(private readonly _contributionApp: ContributionApp) {}

    /**
     * Executes the command, recording the contribution.
     * @param command - The command carrying the contribution.
     * @returns The recorded contribution.
     */
    public async execute(command: RecordContributionCommand): Promise<Contribution> {
        return this._contributionApp.record(
            command.natilleraId,
            command.clientId,
            command.month,
            command.amount,
            command.userId,
        );
    }
}
