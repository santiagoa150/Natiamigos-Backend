import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiExtraModels,
    ApiOkResponse,
    ApiOperation,
    ApiServiceUnavailableResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { ExceptionResponse } from '@shared/infra/adapter/nestjs/exception.response';
import { HealthErrorMessages } from '../../../../domain/error/health-error.constant';
import { HealthResponse } from '../response/health.response';

/**
 * ApiGetHealth bundles all the Swagger decorators for the health check endpoint.
 */
export function ApiGetHealth(): MethodDecorator {
    return applyDecorators(
        ApiExtraModels(ExceptionResponse),
        ApiOperation({
            summary:
                'Tells whether the API can serve requests, checking that its database answers. Public, for the ' +
                'container health check and load balancers.',
        }),
        ApiOkResponse({ description: 'The API and its database answer.', type: HealthResponse }),
        ApiServiceUnavailableResponse({
            description: 'The database does not answer in time, so the API cannot serve requests.',
            schema: {
                allOf: [
                    { $ref: getSchemaPath(ExceptionResponse) },
                    {
                        properties: {
                            statusCode: { example: HttpStatus.SERVICE_UNAVAILABLE },
                            message: { example: HealthErrorMessages.unhealthy() },
                        },
                    },
                ],
            },
        }),
    );
}
