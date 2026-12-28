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
import { NatilleraErrorMessages } from '../../../../../natillera/domain/error/natillera-error.constant';
import { ClientErrorCodes, ClientErrorMessages } from '../../../../domain/error/client-error.constant';
import { RegisterClientRequest } from '../request/register-client.request';
import { ClientResponse } from '../response/client.response';
import { ApiClientAccess, CLIENT_ACCESS_MODULES } from './client-access.swagger';

/**
 * ApiRegisterClient bundles all the Swagger decorators for the register client endpoint.
 */
export function ApiRegisterClient(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(),
        ApiOperation({
            summary:
                'Registers a new client and, with joinActiveNatillera, adds it to the active natillera (this also ' +
                `requires the NATILLERA module). Requires one of these modules: ${CLIENT_ACCESS_MODULES.join(', ')}.`,
        }),
        ApiBody({ type: RegisterClientRequest }),
        ApiCreatedResponse({ description: 'The client was registered successfully.', type: ClientResponse }),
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
                    },
                },
            },
        }),
        ApiConflictResponse({
            description:
                'The holder depends on another client, or the client was asked to join the active natillera, but there ' +
                'is none, it is full or its holder does not take part in it: the client is not registered. If the natillera filled up while it was being registered, the client is registered ' +
                'without joining it.',
            content: {
                'application/json': {
                    schema: {
                        allOf: [
                            { $ref: getSchemaPath(ExceptionResponse) },
                            { properties: { statusCode: { example: HttpStatus.CONFLICT } } },
                        ],
                    },
                    examples: {
                        noActive: {
                            summary: 'No active natillera',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: NatilleraErrorMessages.noActive(),
                            },
                        },
                        clientLimitReached: {
                            summary: 'Natillera full',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: NatilleraErrorMessages.clientLimitReached(2026, 30),
                            },
                        },
                        holderIsDependent: {
                            summary: 'The holder depends on another client',
                            value: {
                                success: false,
                                statusCode: HttpStatus.CONFLICT,
                                message: ClientErrorMessages.holderIsDependent('a7c1d2e3-...'),
                                code: ClientErrorCodes.holderIsDependent,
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
