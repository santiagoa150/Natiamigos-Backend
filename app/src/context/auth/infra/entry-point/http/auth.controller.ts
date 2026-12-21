import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus } from '@nestjs/cqrs';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Exception } from '@shared/domain/error/exception';
import { HttpSuccessfulResponse } from '@shared/infra/entry-point/http/http-successful.response';
import { LoginCommand } from '../../../app/command/login.command';
import { LogoutCommand } from '../../../app/command/logout.command';
import { RefreshTokenCommand } from '../../../app/command/refresh-token.command';
import type { IssuedSession } from '../../../app/session.app';
import { AuthErrorMessages } from '../../../domain/error/auth-error.constant';
import { RefreshTokenCookie } from '../../adapter/nestjs/refresh-token.cookie';
import { LoginRequest } from './request/login.request';
import { LoginResponse } from './response/login.response';
import { RefreshTokenResponse } from './response/refresh-token.response';
import { ApiLogin } from './swagger/login.swagger';
import { ApiLogout } from './swagger/logout.swagger';
import { ApiRefreshToken } from './swagger/refresh-token.swagger';

/**
 * Maximum login attempts allowed per client within LOGIN_THROTTLE_TTL.
 */
const LOGIN_THROTTLE_LIMIT = 5;
const LOGIN_THROTTLE_TTL = 60_000;

/**
 * AuthController exposes the HTTP endpoints for the Auth context.
 * Every endpoint is rate limited; login has a stricter limit to slow down brute-force attempts.
 */
@ApiTags('Auth')
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
    /**
     * @param _commandBus - The command bus used to dispatch auth commands.
     * @param _refreshTokenCookie - Writes, reads and clears the refresh token cookie.
     */
    constructor(
        private readonly _commandBus: CommandBus,
        private readonly _refreshTokenCookie: RefreshTokenCookie,
    ) {}

    /**
     * Logs in a user, starting a session: returns the access token and sets the refresh token cookie.
     * @param request - The login request body.
     * @param response - The Express response, used to set the cookie.
     */
    @Post('login')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: LOGIN_THROTTLE_LIMIT, ttl: LOGIN_THROTTLE_TTL } })
    @ApiLogin()
    public async login(
        @Body() request: LoginRequest,
        @Res({ passthrough: true }) response: Response,
    ): Promise<LoginResponse> {
        const session = await this._commandBus.execute<LoginCommand, IssuedSession>(
            new LoginCommand(request.email, request.password, request.rememberMe ?? false),
        );
        this.keepRefreshToken(response, session);

        const body = new LoginResponse();
        body.accessToken = session.accessToken;
        return body;
    }

    /**
     * Issues a new access token from the refresh token cookie, replacing the refresh token in the cookie. When the
     * refresh token is rejected the cookie is cleared, since it will never work again.
     * @param request - The Express request, used to read the cookie.
     * @param response - The Express response, used to replace or clear the cookie.
     */
    @Post('refresh-token')
    @HttpCode(HttpStatus.OK)
    @ApiRefreshToken()
    public async refreshToken(
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ): Promise<RefreshTokenResponse> {
        const refreshToken = this._refreshTokenCookie.read(request);
        if (!refreshToken) {
            throw new Exception(AuthErrorMessages.invalidRefreshToken(), HttpStatus.UNAUTHORIZED);
        }

        let session: IssuedSession;
        try {
            session = await this._commandBus.execute<RefreshTokenCommand, IssuedSession>(
                new RefreshTokenCommand(refreshToken),
            );
        } catch (error) {
            if (error instanceof Exception && (error.getStatus() as HttpStatus) === HttpStatus.UNAUTHORIZED) {
                this._refreshTokenCookie.clear(response);
            }
            throw error;
        }
        this.keepRefreshToken(response, session);

        const body = new RefreshTokenResponse();
        body.accessToken = session.accessToken;
        return body;
    }

    /**
     * Logs out, ending the session of the refresh token cookie and clearing the cookie. Its access tokens stop working
     * at once.
     * @param request - The Express request, used to read the cookie.
     * @param response - The Express response, used to clear the cookie.
     */
    @Post('logout')
    @HttpCode(HttpStatus.OK)
    @ApiLogout()
    public async logout(
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ): Promise<HttpSuccessfulResponse> {
        await this._commandBus.execute<LogoutCommand, void>(new LogoutCommand(this._refreshTokenCookie.read(request)));
        this._refreshTokenCookie.clear(response);
        return new HttpSuccessfulResponse();
    }

    private keepRefreshToken(response: Response, session: IssuedSession): void {
        if (session.refreshToken !== null) {
            this._refreshTokenCookie.write(response, session.refreshToken, session.persistent, session.expiresAt);
        }
    }
}
