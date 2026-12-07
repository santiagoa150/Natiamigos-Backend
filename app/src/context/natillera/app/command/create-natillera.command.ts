import { ICommand } from '@nestjs/cqrs';
import type { NatilleraTerms } from '../../domain/natillera';

/**
 * CreateNatilleraCommand carries the data needed to start the natillera of a year.
 */
export class CreateNatilleraCommand implements ICommand {
    /**
     * @param year - The year of the natillera.
     * @param terms - The rules the natillera is run by.
     * @param clientIds - The identifiers of the clients that take part in the natillera.
     * @param status - The status of the natillera; ACTIVE when omitted.
     */
    constructor(
        public readonly year: number,
        public readonly terms: NatilleraTerms,
        public readonly clientIds: unknown,
        public readonly status?: string,
    ) {}
}
