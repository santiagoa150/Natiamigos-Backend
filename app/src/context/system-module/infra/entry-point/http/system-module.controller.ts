import { Controller, Get, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { SystemModule } from '../../../domain/system-module';
import { GetEnabledSystemModulesQuery } from '../../../app/query/get-enabled-system-modules.query';
import { SystemModuleResponse } from './response/system-module.response';
import { ApiGetEnabledSystemModules } from './swagger/get-enabled-system-modules.swagger';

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
     * Lists every enabled module.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetEnabledSystemModules()
    public async getEnabled(): Promise<SystemModuleResponse[]> {
        const modules = await this._queryBus.execute<GetEnabledSystemModulesQuery, SystemModule[]>(
            new GetEnabledSystemModulesQuery(),
        );
        return modules.map((module) => SystemModuleResponse.fromDomain(module));
    }
}
