import { IQuery } from '@nestjs/cqrs';

/**
 * GetNatilleraYearsMissingHolderQuery asks in which natilleras a client takes part without a holder: before the client
 * can depend on the holder, the holder must take part in every natillera the client takes part in.
 */
export class GetNatilleraYearsMissingHolderQuery implements IQuery {
    /**
     * @param clientId - The identifier of the client that would depend on the holder.
     * @param holderId - The identifier of the holder.
     */
    constructor(
        public readonly clientId: string,
        public readonly holderId: string,
    ) {}
}
