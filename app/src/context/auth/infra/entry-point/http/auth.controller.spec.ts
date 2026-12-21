import type { CommandBus } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Exception } from '@shared/domain/error/exception';
import { configWith, exceptionOf, fakeBus } from '@test/support/unit';
import { LoginCommand } from '../../../app/command/login.command';
import { LogoutCommand } from '../../../app/command/logout.command';
import { RefreshTokenCommand } from '../../../app/command/refresh-token.command';
import type { IssuedSession } from '../../../app/session.app';
import { RefreshTokenCookie } from '../../adapter/nestjs/refresh-token.cookie';
import { AuthController } from './auth.controller';

const EXPIRES_AT = new Date('2026-03-12T14:30:00.000Z');
const issued = (refreshToken: string | null, persistent = true): IssuedSession => ({
    accessToken: 'access',
    refreshToken,
    persistent,
    expiresAt: EXPIRES_AT,
});

describe('AuthController', () => {
    let refreshed: IssuedSession | Error;
    const commands = fakeBus<CommandBus>()
        .on(LoginCommand, (command) => issued('refresh', command.rememberMe))
        .on(RefreshTokenCommand, () => {
            if (refreshed instanceof Error) {
                throw refreshed;
            }
            return refreshed;
        })
        .on(LogoutCommand, () => undefined);
    const cookie = new RefreshTokenCookie(configWith({}));
    const controller = new AuthController(commands, cookie);
    const withCookie = { cookies: { natiamigos_rt: 'refresh' } } as unknown as Request;

    beforeEach(() => {
        refreshed = issued('new-refresh');
        jest.spyOn(cookie, 'write').mockImplementation();
        jest.spyOn(cookie, 'clear').mockImplementation();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('logs in, sending the access token and keeping the refresh token in the cookie', async () => {
        const response = {} as Response;

        await expect(controller.login({ email: 'a@b.co', password: 'p', rememberMe: true }, response)).resolves.toEqual(
            { accessToken: 'access' },
        );
        expect(commands.sent(LoginCommand).at(-1)).toEqual(new LoginCommand('a@b.co', 'p', true));
        expect(cookie.write).toHaveBeenCalledWith(response, 'refresh', true, EXPIRES_AT);
    });

    it('keeps the cookie for the session only unless asked to remember', async () => {
        await controller.login({ email: 'a@b.co', password: 'p' }, {} as Response);

        expect(commands.sent(LoginCommand).at(-1)?.rememberMe).toBe(false);
        expect(cookie.write).toHaveBeenCalledWith(expect.anything(), 'refresh', false, EXPIRES_AT);
    });

    it('refreshes the access token with the cookie, replacing the refresh token in it', async () => {
        const response = {} as Response;

        await expect(controller.refreshToken(withCookie, response)).resolves.toEqual({ accessToken: 'access' });
        expect(commands.sent(RefreshTokenCommand).at(-1)?.refreshToken).toBe('refresh');
        expect(cookie.write).toHaveBeenCalledWith(response, 'new-refresh', true, EXPIRES_AT);
    });

    it('leaves the cookie as it is when the session keeps its refresh token', async () => {
        refreshed = issued(null);

        await controller.refreshToken(withCookie, {} as Response);

        expect(cookie.write).not.toHaveBeenCalled();
    });

    it('rejects a refresh without the cookie', async () => {
        expect(
            (await exceptionOf(() => controller.refreshToken({ cookies: {} } as Request, {} as Response))).getStatus(),
        ).toBe(HttpStatus.UNAUTHORIZED);
    });

    it('clears the cookie when its refresh token is rejected', async () => {
        refreshed = new Exception('rejected', HttpStatus.UNAUTHORIZED);
        const response = {} as Response;

        expect((await exceptionOf(() => controller.refreshToken(withCookie, response))).getStatus()).toBe(
            HttpStatus.UNAUTHORIZED,
        );
        expect(cookie.clear).toHaveBeenCalledWith(response);
    });

    it.each([new Exception('busy', HttpStatus.CONFLICT), new Error('down')])(
        'keeps the cookie when the refresh fails for another reason (%#)',
        async (failure) => {
            refreshed = failure;

            await expect(controller.refreshToken(withCookie, {} as Response)).rejects.toBe(failure);
            expect(cookie.clear).not.toHaveBeenCalled();
        },
    );

    it('logs out, ending the session of the cookie and clearing it', async () => {
        const response = {} as Response;

        await expect(controller.logout(withCookie, response)).resolves.toEqual({ success: true });
        expect(commands.sent(LogoutCommand).at(-1)).toEqual(new LogoutCommand('refresh'));
        expect(cookie.clear).toHaveBeenCalledWith(response);
    });

    it('logs out without a cookie', async () => {
        await controller.logout({ cookies: {} } as Request, {} as Response);

        expect(commands.sent(LogoutCommand).at(-1)).toEqual(new LogoutCommand(null));
    });
});
