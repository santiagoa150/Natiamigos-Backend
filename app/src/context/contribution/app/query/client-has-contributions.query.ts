import { IQuery } from '@nestjs/cqrs';

/**
 * ClientHasContributionsQuery asks whether a client has contributed to a natillera.
 */
export class ClientHasContributionsQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly clientId: string,
    ) {}
}
