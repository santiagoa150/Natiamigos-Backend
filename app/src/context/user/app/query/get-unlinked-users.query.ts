import { IQuery } from '@nestjs/cqrs';

/**
 * GetUnlinkedUsersQuery asks for the users that are not linked to a client yet, to choose one to link.
 */
export class GetUnlinkedUsersQuery implements IQuery {
    /**
     * @param search - Text the name or the email must contain; every unlinked user when omitted.
     */
    constructor(public readonly search?: string) {}
}
