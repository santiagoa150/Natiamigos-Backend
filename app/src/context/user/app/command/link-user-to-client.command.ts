import { ICommand } from '@nestjs/cqrs';

/**
 * LinkUserToClientCommand links a user to the client it is, so it sees that client's contributions.
 */
export class LinkUserToClientCommand implements ICommand {
    /**
     * @param clientId - The identifier of the client.
     * @param userId - The identifier of the user to link.
     * @param linkedBy - The identifier of the user who links them, for the log.
     */
    constructor(
        public readonly clientId: string,
        public readonly userId: string,
        public readonly linkedBy: string,
    ) {}
}
