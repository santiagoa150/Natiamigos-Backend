import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { CRYPTO_REPOSITORY } from '@shared/domain/port/crypto.repository';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { GetUserByEmailQuery } from '../../user/app/query/get-user-by-email.query';
import type { User } from '../../user/domain/user';
import { AuthErrorMessages } from '../domain/error/auth-error.constant';
import { SessionApp } from './session.app';
import type { IssuedSession } from './session.app';

/**
 * LoginApp orchestrates the login use case.
 */
@Injectable()
export class LoginApp {
    /**
     * @param _queryBus - The query bus used to look up the user in the User context.
     * @param _cryptoRepository - The repository used to compare the provided password against the stored hash.
     * @param _sessionApp - The application service that starts the session of the user.
     */
    constructor(
        private readonly _queryBus: QueryBus,
        @Inject(CRYPTO_REPOSITORY) private readonly _cryptoRepository: CryptoRepository,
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
        const user = await this._queryBus.execute<GetUserByEmailQuery, User | null>(new GetUserByEmailQuery(email));
        if (!user || !(await this._cryptoRepository.compare(password, user.password.toString()))) {
            throw new Exception(AuthErrorMessages.invalidCredentials(), HttpStatus.UNAUTHORIZED);
        }
        if (!user.status.isActive()) {
            throw new Exception(AuthErrorMessages.userInactive(), HttpStatus.FORBIDDEN);
        }

        return this._sessionApp.start(user.id.toString(), user.email.toString(), persistent);
    }
}
