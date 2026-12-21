import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import ms, { type StringValue } from 'ms';
import { Exception } from '@shared/domain/error/exception';
import { AuthErrorMessages } from '../../../domain/error/auth-error.constant';
import { TokenPayload, TokenRepository } from '../../../domain/port/token.repository';

/** The random bytes of a refresh token: 256 bits, so it cannot be guessed. */
const REFRESH_TOKEN_BYTES = 32;

/**
 * NestJwtRepository is the implementation of the TokenRepository port: the access tokens are JWTs signed with
 * @nestjs/jwt, and the refresh tokens are random values from node:crypto, kept by their SHA-256 hash.
 */
@Injectable()
export class NestJwtRepository implements TokenRepository {
    /**
     * @param _jwtService - Used to sign and verify the access tokens.
     * @param _configService - Used to read the JWT secret and the lifetimes.
     */
    constructor(
        private readonly _jwtService: JwtService,
        private readonly _configService: ConfigService,
    ) {}

    /**
     * @inheritDoc
     */
    public async generateAccessToken(payload: TokenPayload): Promise<string> {
        return this._jwtService.signAsync(payload, {
            secret: this._configService.get<string>('JWT_ACCESS_TOKEN_SECRET'),
            expiresIn: this._configService.get<string>('JWT_ACCESS_TOKEN_EXPIRATION') as StringValue,
        });
    }

    /**
     * @inheritDoc
     */
    public async verifyAccessToken(accessToken: string): Promise<TokenPayload> {
        try {
            return await this._jwtService.verifyAsync<TokenPayload>(accessToken, {
                secret: this._configService.get<string>('JWT_ACCESS_TOKEN_SECRET'),
            });
        } catch (error) {
            throw new Exception(AuthErrorMessages.invalidAccessToken(), HttpStatus.UNAUTHORIZED, error);
        }
    }

    /**
     * @inheritDoc
     */
    public generateRefreshToken(): string {
        return randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    }

    /**
     * @inheritDoc
     * A plain SHA-256 is enough: the token is random and long, so it cannot be found from its hash by trying values.
     */
    public hashRefreshToken(refreshToken: string): string {
        return createHash('sha256').update(refreshToken).digest('hex');
    }

    /**
     * @inheritDoc
     */
    public sessionLifetime(): number {
        return ms(this._configService.get<string>('JWT_REFRESH_TOKEN_EXPIRATION') as StringValue);
    }
}
