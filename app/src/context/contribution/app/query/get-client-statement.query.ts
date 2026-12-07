import { IQuery } from '@nestjs/cqrs';

/**
 * GetClientStatementQuery asks what a client contributed to a natillera, month by month.
 */
export class GetClientStatementQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly clientId: string,
    ) {}
}
