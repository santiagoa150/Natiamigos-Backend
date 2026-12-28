import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * UpdateClientRequest represents the HTTP request body to change the name, the phone and the holder of a client.
 */
export class UpdateClientRequest {
    @ApiProperty({ description: 'The new name of the client, from 2 to 100 characters.', example: 'María Gómez' })
    name!: string;

    @ApiPropertyOptional({
        description:
            'The new phone number of the client: 7 to 15 digits, optionally starting with +. Spaces, dots, dashes ' +
            'and parentheses are removed. Omit it, or send null or an empty text, to remove the phone.',
        example: '300 123 4567',
        nullable: true,
        type: String,
    })
    phone?: string | null;

    @ApiPropertyOptional({
        description:
            'The identifier of the client it depends on from now on, its holder, or null to depend on no one. Omit it to keep the holder it has. A dependent cannot have dependents, nor be linked to a user, and takes part only in the ' +
            'natilleras its holder takes part in.',
        example: 'a7c1d2e3-...',
        nullable: true,
        type: String,
    })
    holderId?: string | null;
}
