import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiExtraModels,
    ApiInternalServerErrorResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { ClientErrorMessages } from '../../../../domain/error/client-error.constant';
import { ClientDetailResponse } from '../response/client-detail.response';
import { ApiClientAccess, CLIENT_READ_MODULES } from './client-access.swagger';

/**
 * Builds the Swagger schema of an error response with the given status code and its message.
 */
function errorSchema(statusCode: HttpStatus, message: string): object {
    return {
        allOf: [
            { $ref: getSchemaPath(ExceptionResponse) },
            { properties: { statusCode: { example: statusCode }, message: { example: message } } },
        ],
    };
}

/**
 * ApiGetClient bundles all the Swagger decorators for the get client endpoint.
 */
export function ApiGetClient(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(CLIENT_READ_MODULES),
        ApiOperation({
            summary:
                'Finds a client by its identifier, with its holder and its dependents, e.g. to show its detail. ' +
                `Requires one of these modules: ${CLIENT_READ_MODULES.join(', ')}.`,
        }),
        ApiParam({ name: 'id', description: 'The identifier of the client.', example: 'b3d9f1e2-...' }),
        ApiOkResponse({ description: 'The client.', type: ClientDetailResponse }),
        ApiNotFoundResponse({
            description: 'The client does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, ClientErrorMessages.notFound('b3d9f1e2-...')),
        }),
        ApiInternalServerErrorResponse({
            description: 'An unexpected error occurred while processing the request.',
            schema: errorSchema(HttpStatus.INTERNAL_SERVER_ERROR, SharedErrorMessages.unexpectedDatabaseError()),
        }),
    );
}
