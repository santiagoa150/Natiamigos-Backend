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
            summary: 'Issues a new access token.',
            description: `Reads the refresh token from the httpOnly "${REFRESH_TOKEN_COOKIE}" cookie set at login.`,
        }),
        ApiCookieAuth(REFRESH_TOKEN_COOKIE),
        ApiOkResponse({ description: 'A new access token was issued successfully.', type: RefreshTokenResponse }),
        ApiUnauthorizedResponse({
            description:
                'The refresh token cookie is missing, not valid or has expired, or its user no longer exists or is inactive.',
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
