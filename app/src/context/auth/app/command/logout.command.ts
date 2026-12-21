import { ICommand } from '@nestjs/cqrs';

/**
 * LogoutCommand asks to end the session of a refresh token.
 */
export class LogoutCommand implements ICommand {
    /**
     * @param refreshToken - The refresh token, from the cookie, if there is one.
     */
    constructor(public readonly refreshToken: string | null) {}
}
