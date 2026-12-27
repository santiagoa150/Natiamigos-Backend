import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { CLIENT_ACCESS_MODULES } from '../../../../client/infra/entry-point/http/swagger/client-access.swagger';
import {
    RequireSystemModule,
    SystemModuleAccessGuard,
} from '../../../../system-module/infra/adapter/nestjs/system-module-access.guard';
import { LinkUserToClientCommand } from '../../../app/command/link-user-to-client.command';
import { UnlinkUserFromClientCommand } from '../../../app/command/unlink-user-from-client.command';
import { GetUnlinkedUsersQuery } from '../../../app/query/get-unlinked-users.query';
import { User } from '../../../domain/user';
import { GetUnlinkedUsersRequest } from './request/get-unlinked-users.request';
import { LinkUserRequest } from './request/link-user.request';
import { UserResponse } from './response/user.response';
import { ApiGetUnlinkedUsers, ApiLinkUser, ApiUnlinkUser } from './swagger/client-user.swagger';

/**
 * ClientUserController exposes the HTTP endpoints that link users to the clients they are. They need the same access
 * as changing a client: an access token whose user has a role that grants the CLIENTS or the NATILLERA module.
 */
@ApiTags('Users')
@Controller()
@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)
@RequireSystemModule(...CLIENT_ACCESS_MODULES)
export class ClientUserController {
    /**
     * @param _commandBus - The command bus used to link and unlink users.
     * @param _queryBus - The query bus used to look for users.
     */
    constructor(
        private readonly _commandBus: CommandBus,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Lists the first users that are not linked to a client yet, to choose one to link.
     * @param request - The search text, from the query string.
     */
    @Get('users/unlinked')
    @HttpCode(HttpStatus.OK)
    @ApiGetUnlinkedUsers()
    public async searchUnlinked(@Query() request: GetUnlinkedUsersRequest): Promise<UserResponse[]> {
        const users = await this._queryBus.execute<GetUnlinkedUsersQuery, User[]>(
            new GetUnlinkedUsersQuery(request.search),
        );
        return users.map((user) => UserResponse.fromDomain(user));
    }

    /**
     * Links a user to a client, on behalf of the authenticated user.
     * @param clientId - The identifier of the client.
     * @param request - The user to link.
     * @param httpRequest - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Put('clients/:clientId/user')
    @HttpCode(HttpStatus.OK)
    @ApiLinkUser()
    public async link(
        @Param('clientId') clientId: string,
        @Body() request: LinkUserRequest,
        @Req() httpRequest: AuthenticatedRequest,
    ): Promise<UserResponse> {
        const user = await this._commandBus.execute<LinkUserToClientCommand, User>(
            new LinkUserToClientCommand(clientId, request.userId, httpRequest.user.sub),
        );
        return UserResponse.fromDomain(user);
    }

    /**
     * Unlinks a client from its user, on behalf of the authenticated user.
     * @param clientId - The identifier of the client.
     * @param httpRequest - The request, whose access token was already validated by the JwtAuthGuard.
     */
    @Delete('clients/:clientId/user')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiUnlinkUser()
    public async unlink(@Param('clientId') clientId: string, @Req() httpRequest: AuthenticatedRequest): Promise<void> {
        await this._commandBus.execute(new UnlinkUserFromClientCommand(clientId, httpRequest.user.sub));
    }
}
