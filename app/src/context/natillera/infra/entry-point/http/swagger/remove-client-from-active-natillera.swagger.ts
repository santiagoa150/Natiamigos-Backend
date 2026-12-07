import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiConflictResponse,
    ApiExtraModels,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { NatilleraErrorMessages } from '../../../../domain/error/natillera-error.constant';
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
function example(summary: string, statusCode: HttpStatus, message: string): object {
    return { summary, value: { success: false, statusCode, message } };
}

/**
 * ApiRemoveClientFromActiveNatillera bundles all the Swagger decorators for the remove client from the active
 * natillera endpoint.
 */
export function ApiRemoveClientFromActiveNatillera(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiOperation({
            summary:
                'Removes a client from the active natillera; it keeps at least one client. Removing a client that does ' +
                'not take part in it changes nothing. Requires the NATILLERA module.',
        }),
        ApiNatilleraAccess(),
        ApiParam({ name: 'clientId', description: 'The identifier of the client.', example: 'b3d9f1e2-...' }),
        ApiOkResponse({ description: 'The active natillera, without the client.', type: NatilleraResponse }),
        ApiConflictResponse({
            description: 'No natillera is active, or the client is its last one.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        noActive: example(
                            'No active natillera',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.noActive(),
                        ),
                        lastClient: example(
                            'Last client',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.lastClient(2026),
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
