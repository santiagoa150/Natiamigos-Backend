import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * UpdateClientRequest represents the HTTP request body to change the name and the phone of a client.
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
}
