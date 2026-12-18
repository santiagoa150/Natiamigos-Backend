import type { CommandBus } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { configWith, exceptionOf, fakeBus } from '@test/support/unit';
import { LoginCommand } from '../../../app/command/login.command';
import { RefreshTokenCommand } from '../../../app/command/refresh-token.command';
import { RefreshTokenCookie } from '../../adapter/nestjs/refresh-token.cookie';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
    const commands = fakeBus<CommandBus>()
        .on(LoginCommand, () => ({ accessToken: 'access', refreshToken: 'refresh' }))
        .on(RefreshTokenCommand, (command) => `new-access-for-${command.refreshToken}`);
    const cookie = new RefreshTokenCookie(configWith({ JWT_REFRESH_TOKEN_EXPIRATION: '7d' }));
    const controller = new AuthController(commands, cookie);

    beforeEach(() => {
        jest.spyOn(cookie, 'write').mockImplementation();
        jest.spyOn(cookie, 'clear').mockImplementation();
    });

    it('logs in, sending the access token and keeping the refresh token in the cookie', async () => {
        const response = {} as Response;

        await expect(controller.login({ email: 'a@b.co', password: 'p', rememberMe: true }, response)).resolves.toEqual(
            {
                accessToken: 'access',
            },
        );
        expect(commands.sent(LoginCommand)[0]).toEqual(new LoginCommand('a@b.co', 'p'));
        expect(cookie.write).toHaveBeenCalledWith(response, 'refresh', true);
    });

    it('keeps the cookie for the session only unless asked to remember', async () => {
        await controller.login({ email: 'a@b.co', password: 'p' }, {} as Response);

        expect(cookie.write).toHaveBeenCalledWith(expect.anything(), 'refresh', false);
    });

    it('refreshes the access token with the cookie', async () => {
        const request = { cookies: { natiamigos_rt: 'refresh' } } as unknown as Request;

        await expect(controller.refreshToken(request)).resolves.toEqual({ accessToken: 'new-access-for-refresh' });
    });

    it('rejects a refresh without the cookie', async () => {
        expect((await exceptionOf(() => controller.refreshToken({ cookies: {} } as Request))).getStatus()).toBe(
            HttpStatus.UNAUTHORIZED,
        );
    });

    it('logs out clearing the cookie', () => {
        const response = {} as Response;

        expect(controller.logout(response)).toEqual({ success: true });
        expect(cookie.clear).toHaveBeenCalledWith(response);
    });
});
