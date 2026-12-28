import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiExtraModels,
    ApiForbiddenResponse,
    ApiInternalServerErrorResponse,
    ApiParam,
    ApiUnauthorizedResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { AuthErrorMessages } from '../../../../../auth/domain/error/auth-error.constant';
import { SystemModuleErrorMessages } from '../../../../../system-module/domain/error/system-module-error.constant';

/** The module whose role grants access to the raffles of the natilleras. */
export const RAFFLES_MODULE = 'RAFFLES';

/**
 * Builds the Swagger schema of an error response with the given status code and, optionally, its message.
 */
export function errorSchema(statusCode: HttpStatus, message?: string): object {
    return {
        allOf: [
            { $ref: getSchemaPath(ExceptionResponse) },
            {
                properties: {
                    statusCode: { example: statusCode },
                    ...(message ? { message: { example: message } } : {}),
                },
            },
        ],
    };
}

/**
 * Builds a Swagger example of an error response.
 */
export function errorExample(summary: string, statusCode: HttpStatus, message: string, code?: string): object {
    return { summary, value: { success: false, statusCode, message, ...(code ? { code } : {}) } };
}

/**
 * ApiRaffleAccess bundles the Swagger decorators shared by every raffle endpoint: the natillera in the path, the access
 * token and the responses when it is missing, when the user's role does not grant the RAFFLES module, or when the
 * database fails.
 */
export function ApiRaffleAccess(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiBearerAuth(),
        ApiParam({ name: 'natilleraId', description: 'The identifier of the natillera.', example: 'b3d9f1e2-...' }),
        ApiUnauthorizedResponse({
            description: 'The access token is missing, not valid or has expired, or its user no longer exists.',
            schema: errorSchema(HttpStatus.UNAUTHORIZED, AuthErrorMessages.invalidAccessToken()),
        }),
        ApiForbiddenResponse({
            description: `The user's role does not grant the ${RAFFLES_MODULE} module.`,
            schema: errorSchema(HttpStatus.FORBIDDEN, SystemModuleErrorMessages.moduleAccessDenied([RAFFLES_MODULE])),
        }),
        ApiInternalServerErrorResponse({
            description: 'An unexpected error occurred while processing the request.',
            schema: errorSchema(HttpStatus.INTERNAL_SERVER_ERROR, SharedErrorMessages.unexpectedDatabaseError()),
        }),
    );
}
