import { ICommand } from '@nestjs/cqrs';

/**
 * ClearContributionCommand asks to delete the contribution of a client to a natillera for a month.
 */
export class ClearContributionCommand implements ICommand {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @param month - The month, from 1 (January) to 11 (November).
     */
    constructor(
        public readonly natilleraId: string,
        public readonly clientId: string,
        public readonly month: number,
    ) {}
}
