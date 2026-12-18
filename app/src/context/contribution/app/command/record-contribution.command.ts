import { ICommand } from '@nestjs/cqrs';

/**
 * RecordContributionCommand carries how much a client contributed to a natillera in a month.
 */
export class RecordContributionCommand implements ICommand {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @param month - The month, from 1 (January) to 11 (November).
     * @param amount - The amount, in pesos.
     * @param userId - The identifier of the user recording it.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly clientId: string,
        public readonly month: number,
        public readonly amount: unknown,
        public readonly userId: string,
    ) {}
}
