import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import ms, { type StringValue } from 'ms';

export const REFRESH_TOKEN_COOKIE = 'natiamigos_rt';

/**
 * RefreshTokenCookie writes, reads and clears the refresh token cookie.
 * The cookie is httpOnly (unreachable from JavaScript), SameSite=Strict (not sent on cross-site requests)
 * and scoped to the auth endpoints, so the refresh token is never exposed to the browser code.
 */
@Injectable()
export class RefreshTokenCookie {
    /**
     * @param _configService - Used to read the cookie security flag, the API prefix and the token expiration.
     */
    constructor(private readonly _configService: ConfigService) {}

    /**
     * Writes the refresh token cookie.
     * @param response - The Express response.
     * @param refreshToken - The refresh token to store.
     * @param persistent - When true, the cookie survives browser restarts until the token expires;
     * otherwise it is a session cookie.
     */
    public write(response: Response, refreshToken: string, persistent: boolean): void {
        const maxAge = persistent
            ? ms(this._configService.get<string>('JWT_REFRESH_TOKEN_EXPIRATION') as StringValue)
            : undefined;
        response.cookie(REFRESH_TOKEN_COOKIE, refreshToken, { ...this._options(), maxAge });
    }

    /**
     * Reads the refresh token cookie.
     * @param request - The Express request.
     * @returns The refresh token, or null when the cookie is missing.
     */
    public read(request: Request): string | null {
        const cookies = request.cookies as Record<string, string | undefined> | undefined;
        return cookies?.[REFRESH_TOKEN_COOKIE] ?? null;
    }

    /**
     * Clears the refresh token cookie.
     * @param response - The Express response.
     */
    public clear(response: Response): void {
        response.clearCookie(REFRESH_TOKEN_COOKIE, this._options());
    }

    /**
     * @returns The cookie options shared by every write and clear operation.
     */
    private _options(): CookieOptions {
        const prefix = this._configService.get<string>('APP_GLOBAL_PREFIX') ?? '';
        return {
            httpOnly: true,
            secure: this._configService.get<boolean>('AUTH_COOKIE_SECURE'),
            sameSite: 'strict',
            path: `${prefix.replace(/\/$/, '')}/auth`,
        };
    }
}
