import { IQuery } from '@nestjs/cqrs';
import type { Client } from '../../domain/client';

/**
 * GetClientHoldersQuery asks for the holders of some clients: the clients they depend on.
 */
export class GetClientHoldersQuery implements IQuery {
    /**
     * @param clients - The clients whose holders are needed.
     */
    constructor(public readonly clients: readonly Client[]) {}
}
