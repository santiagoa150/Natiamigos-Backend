import { ApiProperty } from '@nestjs/swagger';
import type { LinkedUser } from '../../../../../user/app/query/get-linked-users.query';
import { Client } from '../../../../domain/client';
import { ClientRefResponse } from './client-ref.response';
import { ClientUserResponse } from './client-user.response';

/**
 * ClientResponse represents a client in the HTTP response body.
 */
export class ClientResponse {
    @ApiProperty({ description: 'The unique identifier of the client.', example: 'b3d9f1e2-...' })
    id!: string;

    @ApiProperty({ description: 'The name of the client.', example: 'María Gómez' })
    name!: string;

    @ApiProperty({
        description: 'The phone number of the client, with only its digits and an optional leading +.',
        example: '3001234567',
        nullable: true,
        type: String,
    })
    phone!: string | null;

    @ApiProperty({
        description:
            'The client it depends on, its holder; null when it depends on no one. A dependent cannot be linked to ' +
            "a user: its holder's user sees its contributions.",
        nullable: true,
        type: ClientRefResponse,
    })
    holder!: ClientRefResponse | null;

    @ApiProperty({
        description: 'The user linked to the client, who sees its contributions; null when it has none.',
        nullable: true,
        type: ClientUserResponse,
    })
    user!: ClientUserResponse | null;

    /**
     * Creates a ClientResponse from a Client domain entity.
     * @param client - The domain entity to convert.
     * @param user - The user linked to the client, if any.
     * @param holder - The client it depends on, if any.
     */
    public static fromDomain(
        client: Client,
        user: LinkedUser | null = null,
        holder: Client | null = null,
    ): ClientResponse {
        return ClientResponse.fill(new ClientResponse(), client, user, holder);
    }

    /**
     * Fills a ClientResponse, or a response that extends it, from a Client domain entity.
     */
    protected static fill<T extends ClientResponse>(
        response: T,
        client: Client,
        user: LinkedUser | null,
        holder: Client | null,
    ): T {
        response.id = client.id.toString();
        response.name = client.name.toString();
        response.phone = client.phone?.toString() ?? null;
        response.holder = holder ? ClientRefResponse.fromDomain(holder) : null;
        response.user = user ? ClientUserResponse.fromLinkedUser(user) : null;
        return response;
    }
}
