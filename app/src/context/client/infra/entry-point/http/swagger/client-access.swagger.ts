import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiExtraModels,
    ApiForbiddenResponse,
    ApiUnauthorizedResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { AuthErrorMessages } from '../../../../../auth/domain/error/auth-error.constant';
import { SystemModuleErrorMessages } from '../../../../../system-module/domain/error/system-module-error.constant';

/** The module that manages the clients. */
export const CLIENTS_MODULE = 'CLIENTS';

/**
 * The modules whose role grants access to the client endpoints: CLIENTS, and NATILLERA because starting a natillera
 * means choosing (and, if missing, registering) the clients that join it.
 */
export const CLIENT_ACCESS_MODULES = [CLIENTS_MODULE, 'NATILLERA'];

/**
 * The modules whose role can read a single client: those with access to the clients, and CONSOLIDATED, from which the
 * detail of a client is opened too.
 */
export const CLIENT_READ_MODULES = [...CLIENT_ACCESS_MODULES, 'CONSOLIDATED'];

/** The module needed, besides access to the clients, to add a client to the active natillera. */
export const NATILLERA_MODULE = 'NATILLERA';

/**
 * ApiClientAccess bundles the Swagger decorators shared by every client endpoint: the access token and the
 * responses when it is missing or when the user's role grants none of the modules that give access.
 * @param modules - The modules that give access to the endpoint; by default, those of every client endpoint.
 */
export function ApiClientAccess(modules: readonly string[] = CLIENT_ACCESS_MODULES): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiBearerAuth(),
        ApiUnauthorizedResponse({
            description: 'The access token is missing, not valid or has expired, or its user no longer exists.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.UNAUTHORIZED },
                            message: { example: AuthErrorMessages.invalidAccessToken() },
                        },
                    },
                ],
            },
        }),
        ApiForbiddenResponse({
            description: `The user's role grants none of these modules: ${modules.join(', ')}.`,
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.FORBIDDEN },
                            message: { example: SystemModuleErrorMessages.moduleAccessDenied(modules) },
                        },
                    },
                ],
            },
        }),
    );
}
