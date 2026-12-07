import { Inject, Injectable } from '@nestjs/common';
import { TOKEN_REPOSITORY } from '../domain/port/token.repository';
import type { TokenPayload, TokenRepository } from '../domain/port/token.repository';

/**
 * AccessTokenApp orchestrates the access token use cases.
 */
@Injectable()
export class AccessTokenApp {
    /**
     * @param _tokenRepository - The repository used to verify access tokens.
     */
    constructor(@Inject(TOKEN_REPOSITORY) private readonly _tokenRepository: TokenRepository) {}

    /**
     * Validates the given access token, returning its payload.
     * @param accessToken - The access token to validate.
     * @returns The decoded token payload.
     */
    public async validate(accessToken: string): Promise<TokenPayload> {
        return this._tokenRepository.verifyAccessToken(accessToken);
    }
}
