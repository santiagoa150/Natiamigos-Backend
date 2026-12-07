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

/** The module whose role grants access to the contributions: the consolidated of the natillera. */
export const CONSOLIDATED_MODULE = 'CONSOLIDATED';

/** The module that shows users what the client they are linked to saved: its own contributions. */
export const SAVINGS_MODULE = 'SAVINGS';

/** The modules from which the detail of a client, with its contributions, is opened. */
export const CLIENT_STATEMENT_MODULES = [CONSOLIDATED_MODULE, 'CLIENTS'];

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
 * ApiContributionAccess bundles the Swagger decorators shared by every contribution endpoint: the natillera in the
 * path, the access token and the responses when it is missing, when the user's role grants none of the modules that
 * give access, or when the database fails.
 * @param modules - The modules that give access to the endpoint; CONSOLIDATED by default.
 * @param inNatillera - Whether the natillera is in the path.
 */
export function ApiContributionAccess(
    modules: readonly string[] = [CONSOLIDATED_MODULE],
    inNatillera = true,
): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiBearerAuth(),
        ...(inNatillera
            ? [
                  ApiParam({
                      name: 'natilleraId',
                      description: 'The identifier of the natillera.',
                      example: 'b3d9f1e2-...',
                  }),
              ]
            : []),
        ApiUnauthorizedResponse({
            description: 'The access token is missing, not valid or has expired, or its user no longer exists.',
            schema: errorSchema(HttpStatus.UNAUTHORIZED, AuthErrorMessages.invalidAccessToken()),
        }),
        ApiForbiddenResponse({
            description: `The user's role grants none of these modules: ${modules.join(', ')}.`,
            schema: errorSchema(HttpStatus.FORBIDDEN, SystemModuleErrorMessages.moduleAccessDenied(modules)),
        }),
        ApiInternalServerErrorResponse({
            description: 'An unexpected error occurred while processing the request.',
            schema: errorSchema(HttpStatus.INTERNAL_SERVER_ERROR, SharedErrorMessages.unexpectedDatabaseError()),
        }),
    );
}
