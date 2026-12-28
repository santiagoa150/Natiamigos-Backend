import { ApiProperty } from '@nestjs/swagger';
import type { ClientHolder } from '../../../../app/query/get-clients-by-ids.query';
import { Client } from '../../../../domain/client';

/**
 * ClientRefResponse represents, in the HTTP response body, a client named by another one: its holder or a dependent.
 */
export class ClientRefResponse {
    @ApiProperty({ description: 'The unique identifier of the client.', example: 'b3d9f1e2-...' })
    id!: string;

    @ApiProperty({ description: 'The name of the client.', example: 'Ana Gómez' })
    name!: string;

    /**
     * Creates a ClientRefResponse from a Client domain entity.
     * @param client - The client to name.
     */
    public static fromDomain(client: Client): ClientRefResponse {
        const response = new ClientRefResponse();
        response.id = client.id.toString();
        response.name = client.name.toString();
        return response;
    }

    /**
     * Creates a ClientRefResponse from the summary of a client.
     * @param client - The identifier and the name of the client to name.
     */
    public static from(client: ClientHolder): ClientRefResponse {
        return Object.assign(new ClientRefResponse(), { id: client.id, name: client.name });
    }
}
