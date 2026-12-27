import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SessionApp } from '../session.app';
import type { TokenPayload } from '../../domain/port/token.repository';
import { ValidateAccessTokenQuery } from './validate-access-token.query';

/**
 * ValidateAccessTokenQueryHandler handles the ValidateAccessTokenQuery, delegating to the SessionApp.
 */
@QueryHandler(ValidateAccessTokenQuery)
export class ValidateAccessTokenQueryHandler implements IQueryHandler<ValidateAccessTokenQuery> {
    /**
     * @param _sessionApp - The application service used to validate access tokens.
     */
    constructor(private readonly _sessionApp: SessionApp) {}

    /**
     * Executes the query, validating the given access token.
     * @param query - The query carrying the access token to validate.
     * @returns The decoded token payload.
     */
    public async execute(query: ValidateAccessTokenQuery): Promise<TokenPayload> {
        return this._sessionApp.validate(query.accessToken);
    }
}
