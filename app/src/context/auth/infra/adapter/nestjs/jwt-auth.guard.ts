import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Request } from 'express';
import { Exception } from '@shared/domain/error/exception';
import { AuthErrorMessages } from '../../../domain/error/auth-error.constant';
import { TokenPayload } from '../../../domain/port/token.repository';
import { ValidateAccessTokenCommand } from '../../../app/command/validate-access-token.command';

/**
 * AuthenticatedRequest is an Express request whose access token was already validated by the JwtAuthGuard.
 */
export interface AuthenticatedRequest extends Request {
    user: TokenPayload;
}

/**
 * JwtAuthGuard protects routes behind a valid "Authorization: Bearer <access token>" header,
 * dispatching a ValidateAccessTokenCommand through the CQRS command bus to perform the actual validation.
 * The decoded payload is attached to the request as `user`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
    /**
     * @param _commandBus - The command bus used to dispatch the ValidateAccessTokenCommand.
     */
    constructor(private readonly _commandBus: CommandBus) {}

    /**
     * @inheritDoc
     */
    public async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const [scheme, token] = (request.headers.authorization ?? '').split(' ');

        if (scheme !== 'Bearer' || !token) {
            throw new Exception(AuthErrorMessages.invalidAccessToken(), HttpStatus.UNAUTHORIZED);
        }

        request.user = await this._commandBus.execute<ValidateAccessTokenCommand, TokenPayload>(
            new ValidateAccessTokenCommand(token),
        );
        return true;
    }
}
