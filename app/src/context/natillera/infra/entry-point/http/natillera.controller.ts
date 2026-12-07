import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import {
    RequireSystemModule,
    SystemModuleAccessGuard,
} from '../../../../system-module/infra/adapter/nestjs/system-module-access.guard';
import { Natillera } from '../../../domain/natillera';
import { CreateNatilleraCommand } from '../../../app/command/create-natillera.command';
import { FinishNatilleraCommand } from '../../../app/command/finish-natillera.command';
import { GetNatillerasQuery } from '../../../app/query/get-natilleras.query';
import { CreateNatilleraRequest } from './request/create-natillera.request';
import { NatilleraResponse } from './response/natillera.response';
import { ApiCreateNatillera } from './swagger/create-natillera.swagger';
import { ApiFinishNatillera } from './swagger/finish-natillera.swagger';
import { ApiGetNatilleras } from './swagger/get-natilleras.swagger';
import { NATILLERA_MODULE } from './swagger/natillera-access.swagger';

/**
 * NatilleraController exposes the HTTP endpoints for the Natillera context. Every endpoint requires an access token
 * whose user has a role that grants the NATILLERA module.
 */
@ApiTags('Natilleras')
@Controller('natilleras')
@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)
@RequireSystemModule(NATILLERA_MODULE)
export class NatilleraController {
    /**
     * @param _commandBus - The command bus used to dispatch natillera commands.
     * @param _queryBus - The query bus used to dispatch natillera queries.
     */
    constructor(
        private readonly _commandBus: CommandBus,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Lists every natillera, from the most recent year to the oldest.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetNatilleras()
    public async getAll(): Promise<NatilleraResponse[]> {
        const natilleras = await this._queryBus.execute<GetNatillerasQuery, Natillera[]>(new GetNatillerasQuery());
        return natilleras.map((natillera) => NatilleraResponse.fromDomain(natillera));
    }

    /**
     * Starts the natillera of a year.
     * @param request - The create natillera request body.
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiCreateNatillera()
    public async create(@Body() request: CreateNatilleraRequest): Promise<NatilleraResponse> {
        const { year, status, ...terms } = request;
        const natillera = await this._commandBus.execute<CreateNatilleraCommand, Natillera>(
            new CreateNatilleraCommand(year, terms, status),
        );
        return NatilleraResponse.fromDomain(natillera);
    }

    /**
     * Finishes the natillera of a year.
     * @param year - The year of the natillera.
     */
    @Post(':year/finish')
    @HttpCode(HttpStatus.OK)
    @ApiFinishNatillera()
    public async finish(@Param('year', ParseIntPipe) year: number): Promise<NatilleraResponse> {
        const natillera = await this._commandBus.execute<FinishNatilleraCommand, Natillera>(
            new FinishNatilleraCommand(year),
        );
        return NatilleraResponse.fromDomain(natillera);
    }
}
