import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiCookieAuth,
    ApiExtraModels,
    ApiOkResponse,
    ApiOperation,
    ApiUnauthorizedResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { AuthErrorMessages } from '../../../../domain/error/auth-error.constant';
import { REFRESH_TOKEN_COOKIE } from '../../../adapter/nestjs/refresh-token.cookie';
import { RefreshTokenResponse } from '../response/refresh-token.response';

/**
 * ApiRefreshToken bundles all the Swagger decorators for the refresh token endpoint.
 */
export function ApiRefreshToken(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiOperation({
            summary: 'Issues a new access token and replaces the refresh token.',
            description:
                `Reads the refresh token from the httpOnly "${REFRESH_TOKEN_COOKIE}" cookie and replaces it with a new ` +
                'one. The replaced token is still accepted for 30 seconds, without replacing the cookie, so two tabs ' +
                'can refresh at once; after that, using it again ends the session. The session ends, however much ' +
                'it is used, once JWT_REFRESH_TOKEN_EXPIRATION has passed since the login. When the refresh token ' +
                'is rejected the cookie is cleared.',
        }),
        ApiCookieAuth(REFRESH_TOKEN_COOKIE),
        ApiOkResponse({ description: 'A new access token was issued successfully.', type: RefreshTokenResponse }),
        ApiUnauthorizedResponse({
            description:
                'The refresh token cookie is missing or not valid, its session has ended or expired, or its user no ' +
                'longer exists or is inactive.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.UNAUTHORIZED },
                            message: { example: AuthErrorMessages.invalidRefreshToken() },
                        },
                    },
                ],
            },
        }),
    );
}
