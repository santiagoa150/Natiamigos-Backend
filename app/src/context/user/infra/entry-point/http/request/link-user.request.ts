import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * LinkUserRequest represents the HTTP request body to link a user to a client.
 */
export class LinkUserRequest {
    @ApiProperty({ description: 'The identifier of the user to link to the client.', example: 'a1c2e3f4-...' })
    @IsString()
    @IsNotEmpty()
    userId!: string;
}
