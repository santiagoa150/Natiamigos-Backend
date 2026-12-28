import { IQuery } from '@nestjs/cqrs';

/**
 * EnsureActiveNatilleraAcceptsClientQuery checks that a client could join the active natillera now: there is one,
 * the client does not take part in it yet, it is not full and the client's holder, if it has one, takes part in it. It
 * fails with an Exception (409) otherwise.
 */
export class EnsureActiveNatilleraAcceptsClientQuery implements IQuery {
    /**
     * @param clientId - The identifier the client has, or will have once registered.
     * @param holderId - The identifier of the client it depends on, or null when it depends on no one.
     */
    constructor(
        public readonly clientId: string,
        public readonly holderId: string | null = null,
    ) {}
}
