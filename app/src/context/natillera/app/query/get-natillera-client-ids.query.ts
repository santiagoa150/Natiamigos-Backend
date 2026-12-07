import { IQuery } from '@nestjs/cqrs';

/**
 * GetNatilleraClientIdsQuery asks which clients take part in a natillera.
 */
export class GetNatilleraClientIdsQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     */
    constructor(public readonly natilleraId: string) {}
}
