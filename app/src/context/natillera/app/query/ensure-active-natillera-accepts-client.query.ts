import { IQuery } from '@nestjs/cqrs';

/**
 * EnsureActiveNatilleraAcceptsClientQuery checks that a client could join the active natillera now: there is one,
 * the client does not take part in it yet and it is not full. It fails with an Exception (409) otherwise.
 */
export class EnsureActiveNatilleraAcceptsClientQuery implements IQuery {
    /**
     * @param clientId - The identifier the client has, or will have once registered.
     */
    constructor(public readonly clientId: string) {}
}
