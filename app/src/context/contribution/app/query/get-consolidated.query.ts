import { IQuery } from '@nestjs/cqrs';

/**
 * GetConsolidatedQuery asks for the contributions of every client of a natillera, month by month.
 */
export class GetConsolidatedQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     */
    constructor(public readonly natilleraId: string) {}
}
