import { Controller, Get, HttpCode, HttpStatus, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import {
    RequireSystemModule,
    SystemModuleAccessGuard,
} from '../../../../system-module/infra/adapter/nestjs/system-module-access.guard';
import type { UserStatement } from '../../../app/contribution.app';
import { GetUserStatementQuery } from '../../../app/query/get-user-statement.query';
import { UserStatementResponse } from './response/user-statement.response';
import { SAVINGS_MODULE } from './swagger/contribution-access.swagger';
import { ApiGetUserStatement } from './swagger/get-client-statement.swagger';

/**
 * UserContributionController exposes the contributions of the authenticated user, as the client it is linked to. It
 * requires an access token whose user has a role that grants the SAVINGS module.
 */
@ApiTags('Contributions')
@Controller('me/contributions')
@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)
@RequireSystemModule(SAVINGS_MODULE)
export class UserContributionController {
    /**
     * @param _queryBus - The query bus used to dispatch contribution queries.
     */
    constructor(private readonly _queryBus: QueryBus) {}

    /**
     * Finds what the client the authenticated user is linked to, and the clients that depend on it, contributed to the
     * active natillera.
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetUserStatement()
    public async getOwn(@Req() request: AuthenticatedRequest): Promise<UserStatementResponse> {
        const statement = await this._queryBus.execute<GetUserStatementQuery, UserStatement>(
            new GetUserStatementQuery(request.user.sub),
        );
        return UserStatementResponse.fromUserStatement(statement);
    }
}
