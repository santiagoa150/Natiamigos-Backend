import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Put,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import {
    RequireSystemModule,
    SystemModuleAccessGuard,
} from '../../../../system-module/infra/adapter/nestjs/system-module-access.guard';
import type { ClientStatement, Consolidated } from '../../../app/contribution.app';
import { ClearContributionCommand } from '../../../app/command/clear-contribution.command';
import { RecordContributionCommand } from '../../../app/command/record-contribution.command';
import { GetClientStatementQuery } from '../../../app/query/get-client-statement.query';
import { GetConsolidatedQuery } from '../../../app/query/get-consolidated.query';
import { Contribution } from '../../../domain/contribution';
import { RecordContributionRequest } from './request/record-contribution.request';
import { ClientStatementResponse } from './response/client-statement.response';
import { ConsolidatedResponse } from './response/consolidated.response';
import { ContributionResponse } from './response/contribution.response';
import { ApiClearContribution, ApiRecordContribution } from './swagger/contribution-changes.swagger';
import { CLIENT_STATEMENT_MODULES, CONSOLIDATED_MODULE } from './swagger/contribution-access.swagger';
import { ApiGetClientStatement } from './swagger/get-client-statement.swagger';
import { ApiGetConsolidated } from './swagger/get-consolidated.swagger';

/**
 * ContributionController exposes the HTTP endpoints for the Contribution context: the contributions (abonos) of the
 * clients of a natillera, month by month. Every endpoint requires an access token whose user has a role that grants
 * the CONSOLIDATED module; the contributions of a single client can also be read with the CLIENTS module.
 */
@ApiTags('Contributions')
@Controller('natilleras/:natilleraId/contributions')
@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)
@RequireSystemModule(CONSOLIDATED_MODULE)
export class ContributionController {
    /**
     * @param _commandBus - The command bus used to dispatch contribution commands.
     * @param _queryBus - The query bus used to dispatch contribution queries.
     */
    constructor(
        private readonly _commandBus: CommandBus,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Lists every client of a natillera with its contributions, month by month.
     * @param natilleraId - The identifier of the natillera.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetConsolidated()
    public async getConsolidated(@Param('natilleraId') natilleraId: string): Promise<ConsolidatedResponse> {
        const consolidated = await this._queryBus.execute<GetConsolidatedQuery, Consolidated>(
            new GetConsolidatedQuery(natilleraId),
        );
        return ConsolidatedResponse.fromDomain(consolidated);
    }

    /**
     * Finds what a client contributed to a natillera, month by month.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     */
    @Get(':clientId')
    @HttpCode(HttpStatus.OK)
    @RequireSystemModule(...CLIENT_STATEMENT_MODULES)
    @ApiGetClientStatement()
    public async getStatement(
        @Param('natilleraId') natilleraId: string,
        @Param('clientId') clientId: string,
    ): Promise<ClientStatementResponse> {
        const statement = await this._queryBus.execute<GetClientStatementQuery, ClientStatement>(
            new GetClientStatementQuery(natilleraId, clientId),
        );
        return ClientStatementResponse.fromDomain(statement);
    }

    /**
     * Records how much a client contributed to a natillera in a month, on behalf of the authenticated user.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @param month - The month, from 1 (January) to 11 (November).
     * @param body - The record contribution request body.
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Put(':clientId/:month')
    @HttpCode(HttpStatus.OK)
    @ApiRecordContribution()
    public async record(
        @Param('natilleraId') natilleraId: string,
        @Param('clientId') clientId: string,
        @Param('month', ParseIntPipe) month: number,
        @Body() body: RecordContributionRequest,
        @Req() request: AuthenticatedRequest,
    ): Promise<ContributionResponse> {
        const contribution = await this._commandBus.execute<RecordContributionCommand, Contribution>(
            new RecordContributionCommand(natilleraId, clientId, month, body?.amount, request.user.sub),
        );
        return ContributionResponse.fromDomain(contribution);
    }

    /**
     * Deletes the contribution of a client to a natillera for a month, on behalf of the authenticated user.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @param month - The month, from 1 (January) to 11 (November).
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Delete(':clientId/:month')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiClearContribution()
    public async clear(
        @Param('natilleraId') natilleraId: string,
        @Param('clientId') clientId: string,
        @Param('month', ParseIntPipe) month: number,
        @Req() request: AuthenticatedRequest,
    ): Promise<void> {
        await this._commandBus.execute<ClearContributionCommand, void>(
            new ClearContributionCommand(natilleraId, clientId, month, request.user.sub),
        );
    }
}
