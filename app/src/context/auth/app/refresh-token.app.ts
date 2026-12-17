import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { GetUserByIdQuery } from '../../user/app/query/get-user-by-id.query';
import type { User } from '../../user/domain/user';
import { AuthErrorMessages } from '../domain/error/auth-error.constant';
import { TOKEN_REPOSITORY } from '../domain/port/token.repository';
import type { TokenRepository } from '../domain/port/token.repository';

/**
 * RefreshTokenApp orchestrates the refresh token use case.
 */
@Injectable()
export class RefreshTokenApp {
    /**
     * @param _queryBus - The query bus used to look up the user in the User context.
     * @param _tokenRepository - The repository used to verify the refresh token and issue a new access token.
     */
    constructor(
        private readonly _queryBus: QueryBus,
        @Inject(TOKEN_REPOSITORY) private readonly _tokenRepository: TokenRepository,
    ) {}

    /**
     * Issues a new access token from a valid refresh token. The refresh token itself is not rotated.
     * The user must still exist and be active, so deactivating a user ends its session once its current access token
     * expires.
     * @param refreshToken - The refresh token to verify.
     * @returns The newly issued access token.
     * @throws Exception (401) if the refresh token is not valid, or its user no longer exists or is inactive.
     */
    public async refresh(refreshToken: string): Promise<string> {
        const payload = await this._tokenRepository.verifyRefreshToken(refreshToken);
        const user = await this._queryBus.execute<GetUserByIdQuery, User | null>(new GetUserByIdQuery(payload.sub));
        if (!user || !user.status.isActive()) {
            throw new Exception(AuthErrorMessages.invalidRefreshToken(), HttpStatus.UNAUTHORIZED);
        }
        return this._tokenRepository.generateAccessToken({ sub: user.id.toString(), email: user.email.toString() });
    }
}
