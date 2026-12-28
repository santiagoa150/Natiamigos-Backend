import { ApiProperty } from '@nestjs/swagger';
import type { Page } from '@shared/domain/pagination/pagination';
import type { LinkedUser } from '../../../../../user/app/query/get-linked-users.query';
import { Client } from '../../../../domain/client';
import { ClientResponse } from './client.response';

/**
 * ClientPageResponse represents one page of clients in the HTTP response body.
 */
export class ClientPageResponse {
    @ApiProperty({
        description:
            'The clients of the page, ordered by name, each dependent right below its holder when the holder matches ' +
            'the filter too.',
        type: ClientResponse,
        isArray: true,
    })
    items!: ClientResponse[];

    @ApiProperty({ description: 'How many clients match the filter, across every page.', example: 42 })
    total!: number;

    @ApiProperty({ description: 'The page number, starting at 1.', example: 1 })
    page!: number;

    @ApiProperty({ description: 'How many clients each page has.', example: 20 })
    pageSize!: number;

    /**
     * Creates a ClientPageResponse from a page of Client domain entities.
     * @param page - The page to convert.
     * @param users - The users linked to the clients of the page.
     * @param holders - The holders of the clients of the page, by identifier.
     */
    public static fromDomain(
        page: Page<Client>,
        users: readonly LinkedUser[] = [],
        holders: ReadonlyMap<string, Client> = new Map(),
    ): ClientPageResponse {
        const byClient = new Map(users.map((user) => [user.clientId, user]));
        const response = new ClientPageResponse();
        response.items = page.items.map((client) =>
            ClientResponse.fromDomain(
                client,
                byClient.get(client.id.toString()) ?? null,
                (client.holderId && holders.get(client.holderId.toString())) ?? null,
            ),
        );
        response.total = page.total;
        response.page = page.page;
        response.pageSize = page.pageSize;
        return response;
    }
}
