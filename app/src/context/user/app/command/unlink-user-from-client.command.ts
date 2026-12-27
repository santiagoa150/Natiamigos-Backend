import { ICommand } from '@nestjs/cqrs';

/**
 * UnlinkUserFromClientCommand removes the link between a client and its user, if it has one.
 */
export class UnlinkUserFromClientCommand implements ICommand {
    /**
     * @param clientId - The identifier of the client.
     * @param unlinkedBy - The identifier of the user who unlinks them, for the log.
     */
    constructor(
        public readonly clientId: string,
        public readonly unlinkedBy: string,
    ) {}
}
