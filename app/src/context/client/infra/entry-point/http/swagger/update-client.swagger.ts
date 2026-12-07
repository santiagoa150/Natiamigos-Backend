import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBody,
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
import { UpdateClientRequest } from '../request/update-client.request';
import { ClientResponse } from '../response/client.response';
import { ApiClientAccess, CLIENT_ACCESS_MODULES } from './client-access.swagger';

/**
 * Builds the Swagger schema of an error response with the given status code and, optionally, its message.
 */
function errorSchema(statusCode: HttpStatus, message?: string): object {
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
 * ApiUpdateClient bundles all the Swagger decorators for the update client endpoint.
 */
export function ApiUpdateClient(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(),
        ApiOperation({
            summary:
                'Changes the name and the phone of a client. ' +
                `Requires one of these modules: ${CLIENT_ACCESS_MODULES.join(', ')}.`,
        }),
        ApiParam({ name: 'id', description: 'The identifier of the client.', example: 'b3d9f1e2-...' }),
        ApiBody({ type: UpdateClientRequest }),
        ApiOkResponse({ description: 'The client was updated successfully.', type: ClientResponse }),
        ApiBadRequestResponse({
            description: 'The provided data is not valid.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.BAD_REQUEST),
                    examples: {
                        invalidName: {
                            summary: 'Invalid name',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: ClientErrorMessages.invalidName('M', 2, 100),
                            },
                        },
                        invalidPhone: {
                            summary: 'Invalid phone number',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: ClientErrorMessages.invalidPhone('12-34'),
                            },
                        },
                    },
                },
            },
        }),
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
