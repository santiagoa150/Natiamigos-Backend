import { ApiProperty } from '@nestjs/swagger';
import type { LinkedUser } from '../../../../../user/app/query/get-linked-users.query';
import { Client } from '../../../../domain/client';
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
        description: 'The user linked to the client, who sees its contributions; null when it has none.',
        nullable: true,
        type: ClientUserResponse,
    })
    user!: ClientUserResponse | null;

    /**
     * Creates a ClientResponse from a Client domain entity.
     * @param client - The domain entity to convert.
     * @param user - The user linked to the client, if any.
     */
    public static fromDomain(client: Client, user: LinkedUser | null = null): ClientResponse {
        const response = new ClientResponse();
        response.id = client.id.toString();
        response.name = client.name.toString();
        response.phone = client.phone?.toString() ?? null;
        response.user = user ? ClientUserResponse.fromLinkedUser(user) : null;
        return response;
    }
}
