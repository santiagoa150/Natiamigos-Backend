import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import {
    RequireSystemModule,
    SystemModuleAccessGuard,
} from '../../../../system-module/infra/adapter/nestjs/system-module-access.guard';
import { CloseRaffleSelectionCommand } from '../../../app/command/close-raffle-selection.command';
import { FinishRaffleCommand } from '../../../app/command/finish-raffle.command';
import { StartRaffleCommand } from '../../../app/command/start-raffle.command';
import { GetRaffleQuery } from '../../../app/query/get-raffle.query';
import { GetRafflesQuery } from '../../../app/query/get-raffles.query';
import type { RaffleDetail } from '../../../app/raffle.app';
import { Raffle } from '../../../domain/raffle';
import { FinishRaffleRequest } from './request/finish-raffle.request';
import { StartRaffleRequest } from './request/start-raffle.request';
import { RaffleDetailResponse } from './response/raffle-detail.response';
import { RaffleResponse } from './response/raffle.response';
import { RAFFLES_MODULE } from './swagger/raffle-access.swagger';
import {
    ApiCloseRaffleSelection,
    ApiFinishRaffle,
    ApiGetRaffle,
    ApiGetRaffles,
    ApiStartRaffle,
} from './swagger/raffle.swagger';

/**
 * RaffleController exposes the HTTP endpoints for the Raffle context: the ticket sales (sorteos) a natillera runs to
 * earn money. Every endpoint requires an access token whose user has a role that grants the RAFFLES module.
 */
@ApiTags('Raffles')
@Controller('natilleras/:natilleraId/raffles')
@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)
@RequireSystemModule(RAFFLES_MODULE)
export class RaffleController {
    /**
     * @param _commandBus - The command bus used to dispatch raffle commands.
     * @param _queryBus - The query bus used to dispatch raffle queries.
     */
    constructor(
        private readonly _commandBus: CommandBus,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Lists the raffles of a natillera, from the latest to start to the earliest.
     * @param natilleraId - The identifier of the natillera.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetRaffles()
    public async getAll(@Param('natilleraId') natilleraId: string): Promise<RaffleResponse[]> {
        const raffles = await this._queryBus.execute<GetRafflesQuery, Raffle[]>(new GetRafflesQuery(natilleraId));
        return raffles.map((raffle) => RaffleResponse.fromDomain(raffle));
    }

    /**
     * Finds a raffle of a natillera with its participants, ordered by name.
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     */
    @Get(':raffleId')
    @HttpCode(HttpStatus.OK)
    @ApiGetRaffle()
    public async getOne(
        @Param('natilleraId') natilleraId: string,
        @Param('raffleId') raffleId: string,
    ): Promise<RaffleDetailResponse> {
        const detail = await this._queryBus.execute<GetRaffleQuery, RaffleDetail>(
            new GetRaffleQuery(natilleraId, raffleId),
        );
        return RaffleDetailResponse.fromDetail(detail);
    }

    /**
     * Starts a raffle in a natillera, on behalf of the authenticated user.
     * @param natilleraId - The identifier of the natillera.
     * @param body - The start raffle request body.
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiStartRaffle()
    public async start(
        @Param('natilleraId') natilleraId: string,
        @Body() body: StartRaffleRequest,
        @Req() request: AuthenticatedRequest,
    ): Promise<RaffleResponse> {
        const raffle = await this._commandBus.execute<StartRaffleCommand, Raffle>(
            new StartRaffleCommand(
                natilleraId,
                {
                    startDate: body?.startDate,
                    drawDate: body?.drawDate,
                    ticketBooks: body?.ticketBooks,
                    ticketPrice: body?.ticketPrice,
                    shortClientIds: body?.shortClientIds,
                },
                request.user.sub,
            ),
        );
        return RaffleResponse.fromDomain(raffle);
    }

    /**
     * Closes the selection of numbers of a raffle of a natillera, on behalf of the authenticated user.
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Post(':raffleId/close-selection')
    @HttpCode(HttpStatus.OK)
    @ApiCloseRaffleSelection()
    public async closeSelection(
        @Param('natilleraId') natilleraId: string,
        @Param('raffleId') raffleId: string,
        @Req() request: AuthenticatedRequest,
    ): Promise<RaffleResponse> {
        const raffle = await this._commandBus.execute<CloseRaffleSelectionCommand, Raffle>(
            new CloseRaffleSelectionCommand(natilleraId, raffleId, request.user.sub),
        );
        return RaffleResponse.fromDomain(raffle);
    }

    /**
     * Finishes a raffle of a natillera with what it earned, on behalf of the authenticated user.
     * @param natilleraId - The identifier of the natillera.
     * @param raffleId - The identifier of the raffle.
     * @param body - The finish raffle request body.
     * @param request - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Post(':raffleId/finish')
    @HttpCode(HttpStatus.OK)
    @ApiFinishRaffle()
    public async finish(
        @Param('natilleraId') natilleraId: string,
        @Param('raffleId') raffleId: string,
        @Body() body: FinishRaffleRequest,
        @Req() request: AuthenticatedRequest,
    ): Promise<RaffleResponse> {
        const raffle = await this._commandBus.execute<FinishRaffleCommand, Raffle>(
            new FinishRaffleCommand(natilleraId, raffleId, body?.profit, request.user.sub),
        );
        return RaffleResponse.fromDomain(raffle);
    }
}
