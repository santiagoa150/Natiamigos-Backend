import { HttpStatus, Injectable } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import type { UserSummary } from '../../user/app/query/get-user-summary.query';
import { VerifyUserCredentialsQuery } from '../../user/app/query/verify-user-credentials.query';
import { AuthErrorMessages } from '../domain/error/auth-error.constant';
import { SessionApp } from './session.app';
import type { IssuedSession } from './session.app';

/**
 * LoginApp orchestrates the login use case.
 */
@Injectable()
export class LoginApp {
    /**
     * @param _queryBus - The query bus used to check the credentials in the User context, which keeps the password.
     * @param _sessionApp - The application service that starts the session of the user.
     */
    constructor(
        private readonly _queryBus: QueryBus,
        private readonly _sessionApp: SessionApp,
    ) {}

    /**
     * Logs in a user, starting a session with its access and refresh tokens.
     * The error thrown when the email or the password is not valid is intentionally the same,
     * to avoid leaking whether a given email is registered. Whether the user is inactive is only told once the
     * password is proven right.
     * @param email - The email of the user.
     * @param password - The password of the user.
     * @param persistent - Whether the user asked to be remembered.
     * @returns The tokens of the new session.
     * @throws Exception (401) if the email or the password is not valid.
     * @throws Exception (403) if the user is inactive.
     */
    public async login(email: string, password: string, persistent: boolean): Promise<IssuedSession> {
        const user = await this._queryBus.execute<VerifyUserCredentialsQuery, UserSummary | null>(
            new VerifyUserCredentialsQuery(email, password),
        );
        if (!user) {
            throw new Exception(AuthErrorMessages.invalidCredentials(), HttpStatus.UNAUTHORIZED);
        }
        if (!user.active) {
            throw new Exception(AuthErrorMessages.userInactive(), HttpStatus.FORBIDDEN);
        }

        return this._sessionApp.start(user.id, user.email, persistent);
    }
}
