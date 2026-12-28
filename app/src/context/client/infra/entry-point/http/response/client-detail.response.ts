import { ApiProperty } from '@nestjs/swagger';
import type { ClientHolder } from '../../../../app/query/get-clients-by-ids.query';
import type { LinkedUser } from '../../../../../user/app/query/get-linked-users.query';
import { Client } from '../../../../domain/client';
import { ClientRefResponse } from './client-ref.response';
import { ClientResponse } from './client.response';

/**
 * ClientDetailResponse represents a client with its dependents in the HTTP response body.
 */
export class ClientDetailResponse extends ClientResponse {
    @ApiProperty({
        description: 'The clients that depend on it, ordered by name; none when it has none.',
        type: [ClientRefResponse],
    })
    dependents!: ClientRefResponse[];

    /**
     * Creates a ClientDetailResponse from a Client domain entity.
     * @param client - The domain entity to convert.
     * @param user - The user linked to the client, if any.
     * @param holder - The client it depends on, if any.
     * @param dependents - The clients that depend on it, ordered by name.
     */
    public static fromDetail(
        client: Client,
        user: LinkedUser | null,
        holder: Client | null,
        dependents: readonly ClientHolder[],
    ): ClientDetailResponse {
        const response = ClientResponse.fill(new ClientDetailResponse(), client, user, holder);
        response.dependents = dependents.map((dependent) => ClientRefResponse.from(dependent));
        return response;
    }
}
