import { IQuery } from '@nestjs/cqrs';

/**
 * UserSummary is what the user context tells other contexts about a user, instead of the User entity: never its
 * password.
 */
export interface UserSummary {
    readonly id: string;
    readonly email: string;
    /** Whether the user is ACTIVE: an inactive user cannot sign in or use the API. */
    readonly active: boolean;
    /** The name of its role. */
    readonly role: string;
    /** The identifier of the client the user is, or null when it is not linked to one. */
    readonly clientId: string | null;
}

/**
 * GetUserSummaryQuery asks for the summary of a user.
 */
export class GetUserSummaryQuery implements IQuery {
    /**
     * @param id - The identifier of the user.
     */
    constructor(public readonly id: string) {}
}
