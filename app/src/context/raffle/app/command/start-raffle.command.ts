import { ICommand } from '@nestjs/cqrs';
import type { RaffleStart } from '../raffle.app';

/**
 * StartRaffleCommand carries the raffle to start in a natillera.
 */
export class StartRaffleCommand implements ICommand {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param start - When the raffle runs and, optionally, how many tickets it sells and at what price.
     * @param userId - The identifier of the user starting it.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly start: RaffleStart,
        public readonly userId: string,
    ) {}
}
