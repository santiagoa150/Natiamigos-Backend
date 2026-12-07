import { ICommand } from '@nestjs/cqrs';

/**
 * FinishNatilleraCommand requests closing the natillera of a year.
 */
export class FinishNatilleraCommand implements ICommand {
    /**
     * @param year - The year of the natillera.
     */
    constructor(public readonly year: number) {}
}
