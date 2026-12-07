import { Controller, Get, HttpCode, HttpStatus, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { UserSystemModules } from '../../../app/system-module.app';
import { GetUserSystemModulesQuery } from '../../../app/query/get-user-system-modules.query';
import { SystemModuleResponse } from './response/system-module.response';
import { ApiGetUserSystemModules } from './swagger/get-user-system-modules.swagger';

/**
 * SystemModuleController exposes the HTTP endpoints for the SystemModule context.
 */
@ApiTags('Modules')
@Controller('modules')
@UseGuards(JwtAuthGuard)
export class SystemModuleController {
    /**
     * @param _queryBus - The query bus used to dispatch system module queries.
     */
    constructor(private readonly _queryBus: QueryBus) {}

    /**
     * Lists the enabled modules granted to the authenticated user's role, in the order the role sets.
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetUserSystemModules()
    public async getForCurrentUser(@Req() request: AuthenticatedRequest): Promise<SystemModuleResponse[]> {
        const { modules, defaultModule } = await this._queryBus.execute<GetUserSystemModulesQuery, UserSystemModules>(
            new GetUserSystemModulesQuery(request.user.sub),
        );
        return modules.map((module) =>
            SystemModuleResponse.fromDomain(module, module.name.toString() === defaultModule),
        );
    }
}
