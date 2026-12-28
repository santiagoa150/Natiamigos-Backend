import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiExtraModels,
    ApiInternalServerErrorResponse,
    ApiOperation,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { NatilleraErrorCodes, NatilleraErrorMessages } from '../../../../domain/error/natillera-error.constant';
import { NatilleraStatus } from '../../../../domain/value-object/natillera-status.value-object';
import { MAX_TICKET_BOOKS } from '../../../../domain/value-object/ticket-book-count.value-object';
import { MAX_TICKET_PRICE } from '../../../../domain/value-object/ticket-price.value-object';
import { CreateNatilleraRequest } from '../request/create-natillera.request';
import { NatilleraResponse } from '../response/natillera.response';
import { ApiNatilleraAccess } from './natillera-access.swagger';

/**
 * ApiCreateNatillera bundles all the Swagger decorators for the create natillera endpoint.
 */
export function ApiCreateNatillera(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiNatilleraAccess(),
        ApiOperation({
            summary:
                'Starts the natillera of a year, with the terms it is run by and the clients that take part in it. ' +
                'Requires the NATILLERA module.',
        }),
        ApiBody({ type: CreateNatilleraRequest }),
        ApiCreatedResponse({ description: 'The natillera was created successfully.', type: NatilleraResponse }),
        ApiBadRequestResponse({
            description: 'The provided data is not valid.',
            content: {
                'application/json': {
                    schema: {
                        allOf: [
                            { $ref: getSchemaPath(ExceptionResponse) },
                            { properties: { statusCode: { example: HttpStatus.BAD_REQUEST } } },
                        ],
                    },
                    examples: {
                        invalidYear: {
                            summary: 'Invalid year',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidYear(1999, 2000, 2100),
                            },
                        },
                        invalidStatus: {
                            summary: 'Invalid status',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidStatus('CLOSED', Object.values(NatilleraStatus)),
                            },
                        },
                        invalidPercentage: {
                            summary: 'Invalid percentage',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidPercentage('loan interest percentage', 120),
                            },
                        },
                        invalidMoney: {
                            summary: 'Invalid amount',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidMoney('minimum monthly contribution', -1),
                            },
                        },
                        invalidPenaltyFreeDays: {
                            summary: 'Invalid penalty-free days',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidPenaltyFreeDays(40, 31),
                            },
                        },
                        invalidClientLimit: {
                            summary: 'Invalid client limit',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidClientLimit(0, 10000),
                            },
                        },
                        invalidTicketBooks: {
                            summary: 'Invalid ticket books per raffle',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidTicketBooks(0, MAX_TICKET_BOOKS),
                            },
                        },
                        invalidTicketPrice: {
                            summary: 'Invalid ticket price',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.invalidTicketPrice(0, MAX_TICKET_PRICE),
                            },
                        },
                        noClients: {
                            summary: 'No clients',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.noClients(),
                            },
                        },
                        clientLimitExceeded: {
                            summary: 'More clients than the limit',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.clientLimitExceeded(32, 30),
                            },
                        },
                        clientsNotFound: {
                            summary: 'Unknown clients',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.clientsNotFound(['b3d9f1e2-...']),
                            },
                        },
                        holderMissing: {
                            summary: 'A dependent without its holder',
                            value: {
                                success: false,
                                statusCode: HttpStatus.BAD_REQUEST,
                                message: NatilleraErrorMessages.holdersMissing([
                                    { clientId: 'b3d9f1e2-...', holderId: 'a7c1d2e3-...' },
                                ]),
                                code: NatilleraErrorCodes.holderMissing,
                            },
                        },
                    },
                },
            },
        }),
        ApiConflictResponse({
            description: 'The natillera of the given year already exists, or another natillera is still active.',
            content: {
                'application/json': {
                    schema: {
                        allOf: [
                            { $ref: getSchemaPath(ExceptionResponse) },
                            { properties: { statusCode: { example: HttpStatus.CONFLICT } } },
                        ],
                    },
                    examples: {
                        yearAlreadyExists: {
                            summary: 'Year already exists',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: NatilleraErrorMessages.yearAlreadyExists(2026),
                            },
                        },
                        activeAlreadyExists: {
                            summary: 'Another natillera is active',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: NatilleraErrorMessages.activeAlreadyExists(2025),
                            },
                        },
                    },
                },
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
