import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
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
import { NatilleraErrorCodes, NatilleraErrorMessages } from '../../../../domain/error/natillera-error.constant';
import { NatilleraResponse } from '../response/natillera.response';
import { ApiNatilleraAccess } from './natillera-access.swagger';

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
 * Builds a Swagger example of an error response.
 */
function example(summary: string, statusCode: HttpStatus, message: string, code?: string): object {
    return { summary, value: { success: false, statusCode, message, ...(code ? { code } : {}) } };
}

/**
 * ApiAddClientToActiveNatillera bundles all the Swagger decorators for the add client to the active natillera endpoint.
 */
export function ApiAddClientToActiveNatillera(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiOperation({
            summary:
                'Adds a client to the active natillera, if it is not full. Adding a client that already takes part in ' +
                'it changes nothing. A client that depends on another one joins only when its holder takes part in it. ' +
                'Requires the NATILLERA module.',
        }),
        ApiNatilleraAccess(),
        ApiParam({ name: 'clientId', description: 'The identifier of the client.', example: 'b3d9f1e2-...' }),
        ApiOkResponse({ description: 'The active natillera, with the client.', type: NatilleraResponse }),
        ApiNotFoundResponse({
            description: 'The client does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, NatilleraErrorMessages.clientsNotFound(['b3d9f1e2-...'])),
        }),
        ApiConflictResponse({
            description: `No natillera is active, it is full, or the client's holder does not take part in it (code ${NatilleraErrorCodes.holderMissing}).`,
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        noActive: example(
                            'No active natillera',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.noActive(),
                        ),
                        clientLimitReached: example(
                            'Natillera full',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.clientLimitReached(2026, 30),
                        ),
                        holderMissing: example(
                            'Holder not in the natillera',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.holderNotJoined('b3d9f1e2-...', 'a7c1d2e3-...', 2026),
                            NatilleraErrorCodes.holderMissing,
                        ),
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
