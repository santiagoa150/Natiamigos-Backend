import { IQuery } from '@nestjs/cqrs';

/**
 * GetRaffleQuery asks for a raffle of a natillera with its participants.
 */
export class GetRaffleQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly raffleId: string,
    ) {}
}
