import { IQuery } from '@nestjs/cqrs';

/**
 * VerifyUserCredentialsQuery asks the user context whether an email and a password belong to a user. The password is
 * compared inside the user context, so its hash never leaves it.
 */
export class VerifyUserCredentialsQuery implements IQuery {
    /**
     * @param email - The email of the user.
     * @param password - The password to check.
     */
    constructor(
        public readonly email: string,
        public readonly password: string,
    ) {}
}
