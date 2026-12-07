import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * RegisterClientRequest represents the HTTP request body to register a new client.
 */
export class RegisterClientRequest {
    @ApiProperty({ description: 'The name of the client, from 2 to 100 characters.', example: 'María Gómez' })
    name!: string;

    @ApiPropertyOptional({
        description:
            'The phone number of the client: 7 to 15 digits, optionally starting with +. Spaces, dots, dashes and ' +
            'parentheses are removed. Omit it, or send null or an empty text, when the client has none.',
        example: '300 123 4567',
        nullable: true,
        type: String,
    })
    phone?: string | null;

    @ApiPropertyOptional({
        description:
            'Whether the client also joins the active natillera. It fails if there is no active natillera, ' +
            'it is full. ' +
            'Requires the NATILLERA module too.',
        default: false,
        example: true,
    })
    joinActiveNatillera?: boolean;
}
