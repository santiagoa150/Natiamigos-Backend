import { IQuery } from '@nestjs/cqrs';

/**
 * GetRafflesQuery asks for the raffles of a natillera.
 */
export class GetRafflesQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     */
    constructor(public readonly natilleraId: string) {}
}
