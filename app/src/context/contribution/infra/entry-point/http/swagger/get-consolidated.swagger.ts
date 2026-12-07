import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { ContributionErrorMessages } from '../../../../domain/error/contribution-error.constant';
import { ConsolidatedResponse } from '../response/consolidated.response';
import { ApiContributionAccess, errorSchema } from './contribution-access.swagger';

/**
 * ApiGetConsolidated bundles all the Swagger decorators for the consolidated endpoint.
 */
export function ApiGetConsolidated(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Lists every client of a natillera, ordered by name, with its contributions month by month. Requires ' +
                'the CONSOLIDATED module.',
        }),
        ApiContributionAccess(),
        ApiOkResponse({
            description: 'The contributions of every client of the natillera.',
            type: ConsolidatedResponse,
        }),
        ApiNotFoundResponse({
            description: 'The natillera does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, ContributionErrorMessages.natilleraNotFound('b3d9f1e2-...')),
        }),
    );
}
