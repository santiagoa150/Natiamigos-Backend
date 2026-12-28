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

    @ApiPropertyOptional({
        description:
            'The identifier of the client it depends on, its holder. Omit it, or send null, when it depends on no one. A dependent cannot have dependents, nor be linked to a user, and takes part only in the ' +
            'natilleras its holder takes part in.',
        example: 'a7c1d2e3-...',
        nullable: true,
        type: String,
    })
    holderId?: string | null;
}
