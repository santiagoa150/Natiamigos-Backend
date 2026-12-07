import { IQuery } from '@nestjs/cqrs';
import type { ClientFilter } from '../client.app';

/**
 * GetClientsQuery asks for one page of clients, ordered by name.
 */
export class GetClientsQuery implements IQuery {
    /**
     * @param page - The page number, starting at 1; the first page when omitted.
     * @param pageSize - How many clients each page has; the default size when omitted.
     * @param filter - What the clients must match.
     */
    constructor(
        public readonly page: number | undefined,
        public readonly pageSize: number | undefined,
        public readonly filter: ClientFilter,
    ) {}
}
