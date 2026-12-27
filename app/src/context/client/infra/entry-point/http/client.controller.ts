import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import type { Page } from '@shared/domain/pagination/pagination';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { UserHasSystemModuleQuery } from '../../../../system-module/app/query/user-has-system-module.query';
import { GetLinkedUsersQuery } from '../../../../user/app/query/get-linked-users.query';
import type { LinkedUser } from '../../../../user/app/query/get-linked-users.query';
import { SystemModuleErrorMessages } from '../../../../system-module/domain/error/system-module-error.constant';
import {
    RequireSystemModule,
    SystemModuleAccessGuard,
} from '../../../../system-module/infra/adapter/nestjs/system-module-access.guard';
import { Client } from '../../../domain/client';
import { RegisterClientCommand } from '../../../app/command/register-client.command';
import { UpdateClientCommand } from '../../../app/command/update-client.command';
import { GetClientQuery } from '../../../app/query/get-client.query';
import { GetClientsQuery } from '../../../app/query/get-clients.query';
import { GetClientsRequest } from './request/get-clients.request';
import { RegisterClientRequest } from './request/register-client.request';
import { UpdateClientRequest } from './request/update-client.request';
import { ClientPageResponse } from './response/client-page.response';
import { ClientResponse } from './response/client.response';
import { CLIENT_ACCESS_MODULES, CLIENT_READ_MODULES, NATILLERA_MODULE } from './swagger/client-access.swagger';
import { ApiGetClient } from './swagger/get-client.swagger';
import { ApiGetClients } from './swagger/get-clients.swagger';
import { ApiRegisterClient } from './swagger/register-client.swagger';
import { ApiUpdateClient } from './swagger/update-client.swagger';

/**
 * ClientController exposes the HTTP endpoints for the Client context. Every endpoint requires an access token whose
 * user has a role that grants the CLIENTS or the NATILLERA module; adding a client to the active natillera also needs
 * the NATILLERA module. A single client can also be read with the CONSOLIDATED module. The clients are given with the
 * user linked to each, which the user context knows.
 */
@ApiTags('Clients')
@Controller('clients')
@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)
@RequireSystemModule(...CLIENT_ACCESS_MODULES)
export class ClientController {
    /**
     * @param _commandBus - The command bus used to dispatch client commands.
     * @param _queryBus - The query bus used to dispatch client queries.
     */
    constructor(
        private readonly _commandBus: CommandBus,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Lists one page of clients, ordered by name.
     * @param request - The page and the filter, from the query string.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetClients()
    public async search(@Query() request: GetClientsRequest): Promise<ClientPageResponse> {
        const page = await this._queryBus.execute<GetClientsQuery, Page<Client>>(
            new GetClientsQuery(request.page, request.pageSize, {
                search: request.search,
                natilleraId: request.natilleraId,
            }),
        );
        const users = await this.linkedUsers(page.items);
        return ClientPageResponse.fromDomain(page, users);
    }

    /**
     * Finds a client by its identifier.
     * @param id - The identifier of the client.
     */
    @Get(':id')
    @HttpCode(HttpStatus.OK)
    @RequireSystemModule(...CLIENT_READ_MODULES)
    @ApiGetClient()
    public async getById(@Param('id') id: string): Promise<ClientResponse> {
        const client = await this._queryBus.execute<GetClientQuery, Client>(new GetClientQuery(id));
        return this.withUser(client);
    }

    /**
     * Registers a new client and, if asked, adds it to the active natillera.
     * @param request - The register client request body.
     * @param httpRequest - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiRegisterClient()
    public async register(
        @Body() request: RegisterClientRequest,
        @Req() httpRequest: AuthenticatedRequest,
    ): Promise<ClientResponse> {
        const join = await this.joinsActiveNatillera(request.joinActiveNatillera, httpRequest);
        const client = await this._commandBus.execute<RegisterClientCommand, Client>(
            new RegisterClientCommand(request.name, request.phone, join),
        );
        return ClientResponse.fromDomain(client);
    }

    /**
     * Changes the name and the phone of a client.
     * @param id - The identifier of the client.
     * @param request - The update client request body.
     */
    @Put(':id')
    @HttpCode(HttpStatus.OK)
    @ApiUpdateClient()
    public async update(@Param('id') id: string, @Body() request: UpdateClientRequest): Promise<ClientResponse> {
        const client = await this._commandBus.execute<UpdateClientCommand, Client>(
            new UpdateClientCommand(id, request.name, request.phone),
        );
        return this.withUser(client);
    }

    /** The response of a client, with the user linked to it. */
    private async withUser(client: Client): Promise<ClientResponse> {
        const [user] = await this.linkedUsers([client]);
        return ClientResponse.fromDomain(client, user ?? null);
    }

    /** The users linked to some clients, asked to the user context. */
    private async linkedUsers(clients: readonly Client[]): Promise<LinkedUser[]> {
        if (clients.length === 0) {
            return [];
        }
        return this._queryBus.execute<GetLinkedUsersQuery, LinkedUser[]>(
            new GetLinkedUsersQuery(clients.map((client) => client.id.toString())),
        );
    }

    /**
     * Whether the client must join the active natillera: only when asked with `true`. Changing a natillera needs the
     * NATILLERA module, which the CLIENTS module alone does not grant.
     * @throws Exception (403) if asked by a user whose role does not grant the NATILLERA module.
     */
    private async joinsActiveNatillera(value: unknown, request: AuthenticatedRequest): Promise<boolean> {
        if (value !== true) {
            return false;
        }
        const hasModule = await this._queryBus.execute<UserHasSystemModuleQuery, boolean>(
            new UserHasSystemModuleQuery(request.user.sub, [NATILLERA_MODULE]),
        );
        if (!hasModule) {
            throw new Exception(SystemModuleErrorMessages.moduleAccessDenied([NATILLERA_MODULE]), HttpStatus.FORBIDDEN);
        }
        return true;
    }
}
