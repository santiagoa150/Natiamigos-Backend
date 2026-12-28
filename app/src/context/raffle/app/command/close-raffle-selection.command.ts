import { ICommand } from '@nestjs/cqrs';

/**
 * CloseRaffleSelectionCommand carries the raffle whose selection of numbers to close.
 */
export class CloseRaffleSelectionCommand implements ICommand {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @param userId - The identifier of the user closing it.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly raffleId: string,
        public readonly userId: string,
    ) {}
}
