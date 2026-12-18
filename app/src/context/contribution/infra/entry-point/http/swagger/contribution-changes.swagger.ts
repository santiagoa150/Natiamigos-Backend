import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBody,
    ApiConflictResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
} from '@nestjs/swagger';
import { NatilleraErrorMessages } from '../../../../../natillera/domain/error/natillera-error.constant';
import { ContributionErrorMessages } from '../../../../domain/error/contribution-error.constant';
import { MAX_CONTRIBUTION_AMOUNT } from '../../../../domain/value-object/contribution-amount.value-object';
import { CONTRIBUTION_MONTHS } from '../../../../domain/value-object/contribution-month.value-object';
import { RecordContributionRequest } from '../request/record-contribution.request';
import { ContributionResponse } from '../response/contribution.response';
import { ApiContributionAccess, errorExample, errorSchema } from './contribution-access.swagger';

/**
 * The Swagger decorators shared by the endpoints that change a contribution: the client and the month in the path,
 * and the responses when they are not valid or the natillera does not accept the change.
 */
function ApiContributionChange(): MethodDecorator {
    return applyDecorators(
        ApiContributionAccess(),
        ApiParam({ name: 'clientId', description: 'The identifier of the client.', example: 'c4e0a2f3-...' }),
        ApiParam({ name: 'month', description: 'The month, from 1 (January) to 11 (November).', example: 3 }),
        ApiNotFoundResponse({
            description: 'The natillera does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, NatilleraErrorMessages.notFoundById('b3d9f1e2-...')),
        }),
        ApiConflictResponse({
            description: 'The natillera is finished, or the client does not take part in it.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        finished: errorExample(
                            'Natillera finished',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.finishedContributionsLocked(2025),
                        ),
                        clientNotJoined: errorExample(
                            'Client not in the natillera',
                            HttpStatus.CONFLICT,
                            NatilleraErrorMessages.clientNotJoined('c4e0a2f3-...', 2026),
                        ),
                    },
                },
            },
        }),
    );
}

/**
 * ApiRecordContribution bundles all the Swagger decorators for the record contribution endpoint.
 */
export function ApiRecordContribution(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Records how much a client contributed to an active natillera in a month, replacing the amount the ' +
                'month had. Requires the CONSOLIDATED module.',
        }),
        ApiContributionChange(),
        ApiBody({ type: RecordContributionRequest }),
        ApiOkResponse({
            description:
                'The recorded contribution. If the month already had one, it keeps who first recorded it and when.',
            type: ContributionResponse,
        }),
        ApiBadRequestResponse({
            description: 'The month or the amount are not valid.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.BAD_REQUEST),
                    examples: {
                        invalidMonth: errorExample(
                            'Month not valid',
                            HttpStatus.BAD_REQUEST,
                            ContributionErrorMessages.invalidMonth(12, CONTRIBUTION_MONTHS),
                        ),
                        invalidAmount: errorExample(
                            'Amount not valid',
                            HttpStatus.BAD_REQUEST,
                            ContributionErrorMessages.invalidAmount(0, MAX_CONTRIBUTION_AMOUNT),
                        ),
                    },
                },
            },
        }),
    );
}

/**
 * ApiClearContribution bundles all the Swagger decorators for the delete contribution endpoint.
 */
export function ApiClearContribution(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Deletes the contribution of a client to an active natillera for a month; deleting one that does not ' +
                'exist changes nothing. Requires the CONSOLIDATED module.',
        }),
        ApiContributionChange(),
        ApiNoContentResponse({ description: 'The month is left without contribution.' }),
        ApiBadRequestResponse({
            description: 'The month is not valid.',
            schema: errorSchema(
                HttpStatus.BAD_REQUEST,
                ContributionErrorMessages.invalidMonth(12, CONTRIBUTION_MONTHS),
            ),
        }),
    );
}
