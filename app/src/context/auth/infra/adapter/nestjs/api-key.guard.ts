import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Request } from 'express';
import { Exception } from '@shared/domain/error/exception';
import { AuthErrorMessages } from '../../../domain/error/auth-error.constant';
import { ValidateApiKeyQuery } from '../../../app/query/validate-api-key.query';

export const API_KEY_HEADER = 'x-api-key';

/**
 * ApiKeyGuard protects routes behind a valid API key, dispatching a ValidateApiKeyQuery
 * through the CQRS query bus to perform the actual validation.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
    /**
     * @param _queryBus - The query bus used to dispatch the ValidateApiKeyQuery.
     */
    constructor(private readonly _queryBus: QueryBus) {}

    /**
     * @inheritDoc
     */
    public async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<Request>();
        const apiKey = request.headers[API_KEY_HEADER];

        const isValid =
            typeof apiKey === 'string' &&
            (await this._queryBus.execute<ValidateApiKeyQuery, boolean>(new ValidateApiKeyQuery(apiKey)));

        if (!isValid) {
            throw new Exception(AuthErrorMessages.invalidApiKey(), HttpStatus.UNAUTHORIZED);
        }
        return true;
    }
}
