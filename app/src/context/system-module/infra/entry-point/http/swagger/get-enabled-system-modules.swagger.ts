import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiExtraModels,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
    ApiUnauthorizedResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { AuthErrorMessages } from '../../../../../auth/domain/error/auth-error.constant';
import { SystemModuleResponse } from '../response/system-module.response';

/**
 * ApiGetEnabledSystemModules bundles all the Swagger decorators for the get enabled modules endpoint.
 */
export function ApiGetEnabledSystemModules(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiBearerAuth(),
        ApiOperation({ summary: 'Lists every enabled module, used to build the client navigation.' }),
        ApiOkResponse({ description: 'The enabled modules.', type: SystemModuleResponse, isArray: true }),
        ApiUnauthorizedResponse({
            description: 'The access token is missing, not valid or has expired.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.UNAUTHORIZED },
                            message: { example: AuthErrorMessages.invalidAccessToken() },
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
