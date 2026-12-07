import { IQuery } from '@nestjs/cqrs';

/**
 * GetClientQuery asks for a client by its identifier.
 */
export class GetClientQuery implements IQuery {
    /**
     * @param id - The identifier of the client.
     */
    constructor(public readonly id: string) {}
}
