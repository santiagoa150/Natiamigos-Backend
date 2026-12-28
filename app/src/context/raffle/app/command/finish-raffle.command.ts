import { ICommand } from '@nestjs/cqrs';

/**
 * FinishRaffleCommand carries the raffle to finish and what it earned.
 */
export class FinishRaffleCommand implements ICommand {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @param profit - What the raffle earned, in pesos.
     * @param userId - The identifier of the user finishing it.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly raffleId: string,
        public readonly profit: unknown,
        public readonly userId: string,
    ) {}
}
