import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus } from '@nestjs/cqrs';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Exception } from '@shared/domain/error/exception';
import { HttpSuccessfulResponse } from '@shared/infra/entry-point/http/http-successful.response';
import { LoginCommand } from '../../../app/command/login.command';
import { RefreshTokenCommand } from '../../../app/command/refresh-token.command';
import { AuthErrorMessages } from '../../../domain/error/auth-error.constant';
import { AuthTokens } from '../../../domain/port/token.repository';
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
     * Logs in a user, returning the access token and setting the refresh token cookie.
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
        const tokens = await this._commandBus.execute<LoginCommand, AuthTokens>(
            new LoginCommand(request.email, request.password),
        );
        this._refreshTokenCookie.write(response, tokens.refreshToken, request.rememberMe ?? false);

        const body = new LoginResponse();
        body.accessToken = tokens.accessToken;
        return body;
    }

    /**
     * Issues a new access token from the refresh token cookie.
     * @param request - The Express request, used to read the cookie.
     */
    @Post('refresh-token')
    @HttpCode(HttpStatus.OK)
    @ApiRefreshToken()
    public async refreshToken(@Req() request: Request): Promise<RefreshTokenResponse> {
        const refreshToken = this._refreshTokenCookie.read(request);
        if (!refreshToken) {
            throw new Exception(AuthErrorMessages.invalidRefreshToken(), HttpStatus.UNAUTHORIZED);
        }

        const accessToken = await this._commandBus.execute<RefreshTokenCommand, string>(
            new RefreshTokenCommand(refreshToken),
        );

        const body = new RefreshTokenResponse();
        body.accessToken = accessToken;
        return body;
    }

    /**
     * Logs out the current session, clearing the refresh token cookie.
     * @param response - The Express response, used to clear the cookie.
     */
    @Post('logout')
    @HttpCode(HttpStatus.OK)
    @ApiLogout()
    public logout(@Res({ passthrough: true }) response: Response): HttpSuccessfulResponse {
        this._refreshTokenCookie.clear(response);
        return new HttpSuccessfulResponse();
    }
}
