import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiExtraModels,
    ApiInternalServerErrorResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { MAX_PAGE_SIZE } from '@shared/domain/pagination/pagination';
import { ClientErrorMessages } from '../../../../domain/error/client-error.constant';
import { ClientPageResponse } from '../response/client-page.response';
import { ApiClientAccess, CLIENT_ACCESS_MODULES } from './client-access.swagger';

/**
 * Builds the Swagger schema of an error response with the given status code.
 */
function errorSchema(statusCode: HttpStatus): object {
    return {
        allOf: [{ $ref: getSchemaPath(ExceptionResponse) }, { properties: { statusCode: { example: statusCode } } }],
    };
}

/**
 * ApiGetClients bundles all the Swagger decorators for the list clients endpoint.
 */
export function ApiGetClients(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(),
        ApiOperation({
            summary:
                'Lists one page of clients, ordered by name, optionally only those of a natillera or matching a text. ' +
                `Requires one of these modules: ${CLIENT_ACCESS_MODULES.join(', ')}.`,
        }),
        ApiOkResponse({ description: 'The requested page of clients.', type: ClientPageResponse }),
        ApiBadRequestResponse({
            description: 'The page, its size or the search text are not valid.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.BAD_REQUEST),
                    examples: {
                        invalidPage: {
                            summary: 'Invalid page',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: SharedErrorMessages.invalidPage(0),
                            },
                        },
                        invalidPageSize: {
                            summary: 'Invalid page size',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: SharedErrorMessages.invalidPageSize(500, MAX_PAGE_SIZE),
                            },
                        },
                        invalidSearch: {
                            summary: 'Search text too long',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: ClientErrorMessages.invalidSearch(100),
                            },
                        },
                    },
                },
            },
        }),
        ApiNotFoundResponse({
            description: 'The natillera to filter by does not exist.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.NOT_FOUND },
                            message: { example: ClientErrorMessages.natilleraNotFound('b3d9f1e2-...') },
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
