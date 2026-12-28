import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBody,
    ApiConflictResponse,
    ApiExtraModels,
    ApiInternalServerErrorResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import {
    ApiClientAccess,
    CLIENT_ACCESS_MODULES,
} from '../../../../../client/infra/entry-point/http/swagger/client-access.swagger';
import { UserErrorCodes, UserErrorMessages } from '../../../../domain/error/user-error.constant';
import { LinkUserRequest } from '../request/link-user.request';
import { UserResponse } from '../response/user.response';

const CLIENT_ID = 'b3d9f1e2-...';
const MODULES = `Requires one of these modules: ${CLIENT_ACCESS_MODULES.join(', ')}.`;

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

/** An example error body. */
function errorExample(summary: string, statusCode: HttpStatus, message: string, code?: string): object {
    return { summary, value: { success: false, statusCode, message, ...(code ? { code } : {}) } };
}

const clientParam = ApiParam({ name: 'clientId', description: 'The identifier of the client.', example: CLIENT_ID });

const internalError = ApiInternalServerErrorResponse({
    description: 'An unexpected error occurred while processing the request.',
    schema: errorSchema(HttpStatus.INTERNAL_SERVER_ERROR, SharedErrorMessages.unexpectedDatabaseError()),
});

/**
 * ApiGetUnlinkedUsers bundles all the Swagger decorators for the endpoint that looks for the users to link.
 */
export function ApiGetUnlinkedUsers(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(),
        ApiOperation({
            summary:
                'Lists the first 10 users that are not linked to a client yet, ordered by name, to choose one to ' +
                `link. ${MODULES}`,
        }),
        ApiOkResponse({ description: 'The users that match.', type: UserResponse, isArray: true }),
        ApiBadRequestResponse({
            description: 'The search text is too long.',
            schema: errorSchema(HttpStatus.BAD_REQUEST, UserErrorMessages.invalidSearch(100)),
        }),
        internalError,
    );
}

/**
 * ApiLinkUser bundles all the Swagger decorators for the endpoint that links a user to a client.
 */
export function ApiLinkUser(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(),
        ApiOperation({
            summary:
                'Links a user to the client it is, so it sees the contributions of that client. A client has at most ' +
                `one user and a user at most one client; linking them again changes nothing. ${MODULES}`,
        }),
        clientParam,
        ApiBody({ type: LinkUserRequest }),
        ApiOkResponse({ description: 'The user is linked to the client.', type: UserResponse }),
        ApiNotFoundResponse({
            description: 'The client or the user does not exist.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.NOT_FOUND),
                    examples: {
                        clientNotFound: errorExample(
                            'The client does not exist',
                            HttpStatus.NOT_FOUND,
                            UserErrorMessages.clientNotFound(CLIENT_ID),
                        ),
                        userNotFound: errorExample(
                            'The user does not exist',
                            HttpStatus.NOT_FOUND,
                            UserErrorMessages.notFound('a1c2e3f4-...'),
                        ),
                    },
                },
            },
        }),
        ApiConflictResponse({
            description:
                'The user or the client is already linked to someone else, or the client depends on another one; ' +
                '`code` tells which.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        userAlreadyLinked: errorExample(
                            'The user is linked to another client',
                            HttpStatus.CONFLICT,
                            UserErrorMessages.userAlreadyLinked('maria.gomez@example.com'),
                            UserErrorCodes.userAlreadyLinked,
                        ),
                        clientAlreadyLinked: errorExample(
                            'The client is linked to another user',
                            HttpStatus.CONFLICT,
                            UserErrorMessages.clientAlreadyLinked(CLIENT_ID),
                            UserErrorCodes.clientAlreadyLinked,
                        ),
                        clientIsDependent: errorExample(
                            'The client depends on another one',
                            HttpStatus.CONFLICT,
                            UserErrorMessages.clientIsDependent(CLIENT_ID, 'a7c1d2e3-...'),
                            UserErrorCodes.clientIsDependent,
                        ),
                    },
                },
            },
        }),
        internalError,
    );
}

/**
 * ApiUnlinkUser bundles all the Swagger decorators for the endpoint that unlinks a client from its user.
 */
export function ApiUnlinkUser(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiClientAccess(),
        ApiOperation({
            summary:
                'Removes the link between a client and its user, so the user no longer sees its contributions. ' +
                `Unlinking a client without user changes nothing. ${MODULES}`,
        }),
        clientParam,
        ApiNoContentResponse({ description: 'The client is left without user.' }),
        ApiNotFoundResponse({
            description: 'The client does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, UserErrorMessages.clientNotFound(CLIENT_ID)),
        }),
        internalError,
    );
}
