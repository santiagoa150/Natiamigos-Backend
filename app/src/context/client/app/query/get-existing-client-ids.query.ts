import { IQuery } from '@nestjs/cqrs';

/**
 * GetExistingClientIdsQuery asks which of the given identifiers belong to existing clients.
 */
export class GetExistingClientIdsQuery implements IQuery {
    /**
     * @param ids - The identifiers to look for.
     */
    constructor(public readonly ids: readonly string[]) {}
}
