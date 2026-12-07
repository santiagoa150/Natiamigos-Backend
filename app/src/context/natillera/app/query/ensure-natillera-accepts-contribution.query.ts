import { IQuery } from '@nestjs/cqrs';

/**
 * EnsureNatilleraAcceptsContributionQuery checks that the contributions of a client to a natillera can be recorded or
 * changed: the natillera exists, is active and the client takes part in it. It fails with an Exception (404 or 409)
 * otherwise.
 */
export class EnsureNatilleraAcceptsContributionQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     */
    constructor(
        public readonly natilleraId: string,
        public readonly clientId: string,
    ) {}
}
