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
 * Builds the Swagger schema of an error response with the given status code and message.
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
 * ApiFinishNatillera bundles all the Swagger decorators for the finish natillera endpoint.
 */
export function ApiFinishNatillera(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiOperation({
            summary: 'Finishes the natillera of a year, marking it as FINISHED. Requires the NATILLERA module.',
        }),
        ApiNatilleraAccess(),
        ApiParam({ name: 'year', description: 'The year of the natillera.', example: 2026 }),
        ApiOkResponse({ description: 'The natillera was finished successfully.', type: NatilleraResponse }),
        ApiNotFoundResponse({
            description: 'The natillera of the given year does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, NatilleraErrorMessages.notFound(2026)),
        }),
        ApiConflictResponse({
            description:
                'The natillera is already finished, or one of its raffles is not finished yet (code ' +
                `${NatilleraErrorCodes.raffleInProgress}).`,
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT, NatilleraErrorMessages.alreadyFinished(2026)),
                    examples: {
                        alreadyFinished: {
                            summary: 'Already finished',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: NatilleraErrorMessages.alreadyFinished(2026),
                            },
                        },
                        raffleInProgress: {
                            summary: 'A raffle is not finished',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: NatilleraErrorMessages.raffleInProgress(2026),
                                code: NatilleraErrorCodes.raffleInProgress,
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
