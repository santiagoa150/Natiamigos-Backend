import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBody,
    ApiConflictResponse,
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
import { ClientErrorCodes, ClientErrorMessages } from '../../../../domain/error/client-error.constant';
import { UpdateClientRequest } from '../request/update-client.request';
import { ClientDetailResponse } from '../response/client-detail.response';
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
                'Changes the name, the phone and the holder of a client. A client can depend on a holder that depends ' +
                'on no one, only if it has no dependents nor a user and its holder takes part in every natillera it ' +
                'takes part in. ' +
                `Requires one of these modules: ${CLIENT_ACCESS_MODULES.join(', ')}.`,
        }),
        ApiParam({ name: 'id', description: 'The identifier of the client.', example: 'b3d9f1e2-...' }),
        ApiBody({ type: UpdateClientRequest }),
        ApiOkResponse({ description: 'The client was updated successfully.', type: ClientDetailResponse }),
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
                        holderNotFound: {
                            summary: 'Unknown holder',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: ClientErrorMessages.holderNotFound('a7c1d2e3-...'),
                                code: ClientErrorCodes.holderNotFound,
                            },
                        },
                        selfHolder: {
                            summary: 'The client itself as holder',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: ClientErrorMessages.selfHolder('b3d9f1e2-...'),
                                code: ClientErrorCodes.selfHolder,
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
        ApiConflictResponse({
            description:
                'The holder depends on another client, or the client has dependents, a user or natilleras its holder ' +
                'does not take part in; `code` tells which.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        holderIsDependent: {
                            summary: 'The holder depends on another client',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: ClientErrorMessages.holderIsDependent('a7c1d2e3-...'),
                                code: ClientErrorCodes.holderIsDependent,
                            },
                        },
                        hasDependents: {
                            summary: 'The client has dependents',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: ClientErrorMessages.hasDependents('b3d9f1e2-...'),
                                code: ClientErrorCodes.hasDependents,
                            },
                        },
                        linkedToUser: {
                            summary: 'The client has a user',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: ClientErrorMessages.linkedToUser('b3d9f1e2-...'),
                                code: ClientErrorCodes.linkedToUser,
                            },
                        },
                        holderNotInNatilleras: {
                            summary: 'The holder is missing in natilleras',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: ClientErrorMessages.holderNotInNatilleras(
                                    'b3d9f1e2-...',
                                    'a7c1d2e3-...',
                                    [2026],
                                ),
                                code: ClientErrorCodes.holderNotInNatilleras,
                            },
                        },
                    },
                },
            },
        }),
        ApiInternalServerErrorResponse({
            description: 'An unexpected error occurred while processing the request.',
            schema: errorSchema(HttpStatus.INTERNAL_SERVER_ERROR, SharedErrorMessages.unexpectedDatabaseError()),
        }),
    );
}
