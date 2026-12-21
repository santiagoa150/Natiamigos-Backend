export const TOKEN_REPOSITORY = Symbol('TOKEN_REPOSITORY');

/**
 * TokenPayload represents the data encoded into the access tokens.
 */
export interface TokenPayload {
    /** The identifier of the user. */
    sub: string;
    email: string;
    /** The identifier of the session the token was issued for. */
    sid: string;
}

/**
 * TokenRepository defines the operations available to issue and verify authentication tokens.
 */
export interface TokenRepository {
    /**
     * Generates an access token for the given payload.
     * @param payload - The data to encode into the token.
     * @returns The generated access token.
     */
    generateAccessToken(payload: TokenPayload): Promise<string>;

    /**
     * Verifies an access token and returns its decoded payload.
     * @param accessToken - The access token to verify.
     * @returns The decoded token payload.
     * @throws Exception (401) if the token is not valid or has expired.
     */
    verifyAccessToken(accessToken: string): Promise<TokenPayload>;

    /**
     * Generates a refresh token: a random value with nothing encoded, only meaningful to its session.
     */
    generateRefreshToken(): string;

    /**
     * Hashes a refresh token, so the sessions never keep the tokens themselves.
     * @param refreshToken - The refresh token to hash.
     */
    hashRefreshToken(refreshToken: string): string;

    /**
     * How long a session lasts from the login, in milliseconds: its refresh tokens stop working then.
     */
    sessionLifetime(): number;
}
