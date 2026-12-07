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

/** The module whose role grants access to the natillera endpoints. */
export const NATILLERA_MODULE = 'NATILLERA';

/**
 * ApiNatilleraAccess bundles the Swagger decorators shared by every natillera endpoint: the access token and the
 * responses when it is missing or when the user's role does not grant the NATILLERA module.
 */
export function ApiNatilleraAccess(): MethodDecorator {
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
            description: `The user's role does not grant the ${NATILLERA_MODULE} module.`,
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.FORBIDDEN },
                            message: { example: SystemModuleErrorMessages.moduleAccessDenied([NATILLERA_MODULE]) },
                        },
                    },
                ],
            },
        }),
    );
}
