import { ApiProperty } from '@nestjs/swagger';
import type { LinkedUser } from '../../../../../user/app/query/get-linked-users.query';

/**
 * ClientUserResponse represents, in the HTTP response body, the user linked to a client.
 */
export class ClientUserResponse {
    @ApiProperty({ description: 'The unique identifier of the user.', example: 'a1c2e3f4-...' })
    id!: string;

    @ApiProperty({ description: 'The name of the user.', example: 'María Gómez' })
    name!: string;

    @ApiProperty({ description: 'The email of the user.', example: 'maria.gomez@example.com' })
    email!: string;

    /**
     * Creates a ClientUserResponse from the user linked to a client.
     * @param user - The linked user.
     */
    public static fromLinkedUser(user: LinkedUser): ClientUserResponse {
        const response = new ClientUserResponse();
        response.id = user.id;
        response.name = user.name;
        response.email = user.email;
        return response;
    }
}
