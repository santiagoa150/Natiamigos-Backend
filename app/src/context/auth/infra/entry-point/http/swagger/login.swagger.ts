import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBody,
    ApiExtraModels,
    ApiForbiddenResponse,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTooManyRequestsResponse,
    ApiUnauthorizedResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { AuthErrorMessages } from '../../../../domain/error/auth-error.constant';
import { REFRESH_TOKEN_COOKIE } from '../../../adapter/nestjs/refresh-token.cookie';
import { LoginRequest } from '../request/login.request';
import { LoginResponse } from '../response/login.response';

/**
 * ApiLogin bundles all the Swagger decorators for the login endpoint.
 */
export function ApiLogin(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiOperation({
            summary: 'Logs in a user.',
            description: `Returns the access token in the body and sets the refresh token in the httpOnly "${REFRESH_TOKEN_COOKIE}" cookie.`,
        }),
        ApiBody({ type: LoginRequest }),
        ApiOkResponse({ description: 'The user was logged in successfully.', type: LoginResponse }),
        ApiUnauthorizedResponse({
            description: 'The provided email or password is not valid.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.UNAUTHORIZED },
                            message: { example: AuthErrorMessages.invalidCredentials() },
                        },
                    },
                ],
            },
        }),
        ApiForbiddenResponse({
            description: 'The email and the password are right, but the user is inactive.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.FORBIDDEN },
                            message: { example: AuthErrorMessages.userInactive() },
                        },
                    },
                ],
            },
        }),
        ApiTooManyRequestsResponse({
            description: 'Too many login attempts in a short period of time.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.TOO_MANY_REQUESTS },
                            message: { example: AuthErrorMessages.tooManyRequests() },
                        },
                    },
                ],
            },
        }),
        ApiInternalServerErrorResponse({
            description: 'An unexpected error occurred while processing the request.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.INTERNAL_SERVER_ERROR },
                            message: { example: SharedErrorMessages.unexpectedDatabaseError() },
                        },
                    },
                ],
            },
        }),
    );
}
