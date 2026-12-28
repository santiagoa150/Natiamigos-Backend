import { ApiProperty } from '@nestjs/swagger';
import type { ClientHolder } from '../../../../../client/app/query/get-clients-by-ids.query';

/**
 * ClientHolderResponse represents, in the HTTP response body, the client a dependent depends on: its holder.
 */
export class ClientHolderResponse {
    @ApiProperty({ description: 'The identifier of the holder.', example: 'a7c1d2e3-...' })
    id!: string;

    @ApiProperty({ description: 'The name of the holder.', example: 'Ana Gómez' })
    name!: string;

    /**
     * Creates a ClientHolderResponse from the holder of a client, or null when it depends on no one.
     * @param holder - The holder.
     */
    public static from(holder: ClientHolder | null): ClientHolderResponse | null {
        return holder ? Object.assign(new ClientHolderResponse(), { id: holder.id, name: holder.name }) : null;
    }
}

/** The Swagger options of the holder of a client. */
export const HOLDER_PROPERTY = {
    description:
        "The client it depends on, its holder; null when it depends on no one. Its holder's user sees its contributions.",
    nullable: true,
    type: ClientHolderResponse,
};
