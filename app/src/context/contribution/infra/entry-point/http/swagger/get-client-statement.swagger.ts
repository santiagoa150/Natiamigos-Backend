import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam } from '@nestjs/swagger';
import {
    ContributionErrorCodes,
    ContributionErrorMessages,
} from '../../../../domain/error/contribution-error.constant';
import { ClientStatementResponse } from '../response/client-statement.response';
import { UserStatementResponse } from '../response/user-statement.response';
import {
    ApiContributionAccess,
    SAVINGS_MODULE,
    CLIENT_STATEMENT_MODULES,
    errorExample,
    errorSchema,
} from './contribution-access.swagger';

/**
 * ApiGetClientStatement bundles all the Swagger decorators for the endpoint of a client's statement.
 */
export function ApiGetClientStatement(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Finds what a client contributed to a natillera, month by month, with the natillera and the client: ' +
                `the detail of the client. Requires one of these modules: ${CLIENT_STATEMENT_MODULES.join(', ')}.`,
        }),
        ApiContributionAccess(CLIENT_STATEMENT_MODULES),
        ApiParam({ name: 'clientId', description: 'The identifier of the client.', example: 'c4e0a2f3-...' }),
        ApiOkResponse({ description: 'What the client contributed to the natillera.', type: ClientStatementResponse }),
        ApiNotFoundResponse({
            description:
                'The natillera or the client do not exist, or the client does not take part in the natillera (code ' +
                `${ContributionErrorCodes.clientNotInNatillera}).`,
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.NOT_FOUND),
                    examples: {
                        natilleraNotFound: errorExample(
                            'Natillera not found',
                            HttpStatus.NOT_FOUND,
                            ContributionErrorMessages.natilleraNotFound('b3d9f1e2-...'),
                        ),
                        clientNotInNatillera: errorExample(
                            'Client not in the natillera',
                            HttpStatus.NOT_FOUND,
                            ContributionErrorMessages.clientNotInNatillera('c4e0a2f3-...', 2026),
                            ContributionErrorCodes.clientNotInNatillera,
                        ),
                    },
                },
            },
        }),
    );
}

/**
 * ApiGetUserStatement bundles all the Swagger decorators for the endpoint of the authenticated user's statement.
 */
export function ApiGetUserStatement(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Finds what the client the authenticated user is linked to contributed to the active natillera, month ' +
                'by month, and what each client that depends on it and takes part in it contributed. Clients only ' +
                'see the active natillera. Requires the SAVINGS module.',
        }),
        ApiContributionAccess([SAVINGS_MODULE], false),
        ApiOkResponse({
            description:
                "What the user's client, and the clients that depend on it, contributed to the active natillera.",
            type: UserStatementResponse,
        }),
        ApiNotFoundResponse({
            description:
                'The user is not linked to a client, no natillera is active, or the client does not take part in it. ' +
                'The code tells them apart.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.NOT_FOUND),
                    examples: {
                        userWithoutClient: errorExample(
                            'User not linked to a client',
                            HttpStatus.NOT_FOUND,
                            ContributionErrorMessages.userWithoutClient(),
                            ContributionErrorCodes.userWithoutClient,
                        ),
                        noActiveNatillera: errorExample(
                            'No natillera active',
                            HttpStatus.NOT_FOUND,
                            ContributionErrorMessages.noActiveNatillera(),
                            ContributionErrorCodes.noActiveNatillera,
                        ),
                        clientNotInNatillera: errorExample(
                            'Client not in the active natillera',
                            HttpStatus.NOT_FOUND,
                            ContributionErrorMessages.clientNotInNatillera('c4e0a2f3-...', 2026),
                            ContributionErrorCodes.clientNotInNatillera,
                        ),
                    },
                },
            },
        }),
    );
}
